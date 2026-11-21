import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useInterfaceTranslation } from '@/app/i18n'

export function JoinShopTooltip({ buttonClassName }: { buttonClassName: string }) {
    const { t } = useInterfaceTranslation()
    const navigate = useNavigate()
    const [open, setOpen] = useState(false)
    const [code, setCode] = useState('')
    const container = useRef<HTMLDivElement>(null)
    const trigger = useRef<HTMLButtonElement>(null)
    const input = useRef<HTMLInputElement>(null)
    const id = useId()
    useEffect(() => {
        if (!open) return
        input.current?.focus()
        const outside = (event: PointerEvent) => { if (!container.current?.contains(event.target as Node)) setOpen(false) }
        const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus() } }
        document.addEventListener('pointerdown', outside)
        document.addEventListener('keydown', escape)
        return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
    }, [open])
    return <div ref={container} className="relative" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false) }}>
        <button ref={trigger} className={buttonClassName} aria-expanded={open} aria-controls={id} aria-haspopup="dialog" onClick={() => setOpen((current) => !current)}>{t('merchant.code')}</button>
        {open && <div id={id} role="dialog" aria-label={t('merchant.code')} className="absolute right-0 top-full z-40 mt-2 w-72 max-w-[calc(100vw-32px)] rounded-md border border-gold/60 bg-panel-strong p-4 shadow-xl">
            <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); if (/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(code)) navigate(`/merchant/shared/${code}`) }}>
                <label className="block text-sm text-gold">{t('merchant.code')}<input ref={input} className="field mt-2 w-full text-cream" maxLength={8} autoComplete="off" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} /></label>
                <button type="submit" className={buttonClassName} disabled={!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(code)}>{t('merchant.join')}</button>
            </form>
        </div>}
    </div>
}
