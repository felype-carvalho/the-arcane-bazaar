import { useEffect, useRef, useState } from 'react'
import { ImageUp } from 'lucide-react'
import { ModalDialog } from '@/components/ui/ModalDialog'
import { AlertDialog } from '@/components/ui/AlertDialog'
import { useInterfaceTranslation } from '@/app/i18n'
import { readPortrait } from '../api/photo'
import { isPortraitUrl } from '../model/portrait'

export function PortraitModal({ hasPortrait, onSave, onClose }: { hasPortrait: boolean; onSave: (photo: string) => void; onClose: () => void }) {
    const { t } = useInterfaceTranslation()
    const [mode, setMode] = useState<'file' | 'url'>('file')
    const [url, setUrl] = useState('')
    const [photo, setPhoto] = useState('')
    const [loaded, setLoaded] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<'merchant.photoError' | 'merchant.photoUrlError'>()
    const [pendingPhoto, setPendingPhoto] = useState<string>()
    const revision = useRef(0)
    useEffect(() => () => { revision.current++ }, [])
    const reset = () => { revision.current++; setPhoto(''); setLoaded(false); setBusy(false); setError(undefined) }
    return <ModalDialog inactive={pendingPhoto !== undefined} title={t('merchant.photo')} titleId="merchant-portrait-title" eyebrow={t('merchant.title')} icon={<ImageUp size={20} />} onClose={onClose}>
        <form className="space-y-4" onSubmit={(event) => {
            event.preventDefault()
            if (!photo || !loaded || busy) return
            if (hasPortrait) setPendingPhoto(photo)
            else onSave(photo)
        }}>
            <fieldset className="flex gap-4 text-sm text-gold">
                <legend className="mb-2">{t('merchant.photoSource')}</legend>
                {(['file', 'url'] as const).map((value) => <label key={value} className="flex items-center gap-2"><input type="radio" name="portrait-source" checked={mode === value} onChange={() => { reset(); setMode(value); setUrl('') }} />{t(value === 'file' ? 'merchant.photoFileOption' : 'merchant.photoUrlOption')}</label>)}
            </fieldset>
            {mode === 'url' ? <label key="url" className="block text-sm text-gold">{t('merchant.photoUrl')}<input type="url" className="field mt-1 w-full" value={url} onChange={(event) => {
                reset()
                const value = event.target.value
                setUrl(value)
                if (isPortraitUrl(value.trim())) setPhoto(value.trim())
                else if (value) setError('merchant.photoUrlError')
            }} /></label> : <label key="file" className="block text-sm text-gold">{t('merchant.photoFile')}<input className="field mt-1 w-full" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
                reset()
                const file = event.target.files?.[0]
                if (!file) return
                const attempt = revision.current
                setBusy(true)
                void readPortrait(file).then((value) => { if (attempt === revision.current) setPhoto(value) }).catch(() => { if (attempt === revision.current) setError('merchant.photoError') }).finally(() => { if (attempt === revision.current) setBusy(false) })
            }} /></label>}
            {photo && <img key={photo} src={photo} alt={t('merchant.photoAlt')} className="mx-auto h-40 w-40 rounded-lg object-cover" onLoad={() => { setLoaded(true); setError(undefined) }} onError={() => { setLoaded(false); setError(mode === 'url' ? 'merchant.photoUrlError' : 'merchant.photoError') }} />}
            {error && <p role="alert" className="text-sm text-red-300">{t(error)}</p>}
            <div className="flex flex-wrap justify-between gap-3">
                {hasPortrait && <button type="button" className="primary-button" onClick={() => setPendingPhoto('')}>{t('merchant.removePhoto')}</button>}
                <div className="ml-auto flex flex-wrap justify-end gap-3">
                    <button type="button" className="secondary-button" onClick={onClose}>{t('merchant.cancel')}</button>
                    <button type="submit" disabled={!photo || !loaded || busy} className="primary-button [--button-border:#28734b] [--button-top:#20543b] [--button-bottom:#173f2c]">{t('merchant.save')}</button>
                </div>
            </div>
        </form>
        {pendingPhoto !== undefined && <AlertDialog
            title={t(pendingPhoto ? 'merchant.confirm.replacePhotoTitle' : 'merchant.confirm.removePhotoTitle')}
            message={t(pendingPhoto ? 'merchant.confirm.replacePhoto' : 'merchant.confirm.removePhoto')}
            onCancel={() => setPendingPhoto(undefined)}
            onConfirm={() => { setPendingPhoto(undefined); onSave(pendingPhoto) }}
        />}
    </ModalDialog>
}
