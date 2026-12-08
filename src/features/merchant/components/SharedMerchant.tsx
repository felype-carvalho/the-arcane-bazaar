import { ALIGNMENTS, SPECIES, alignmentValue } from '../model/identity'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useInterfaceTranslation } from '@/app/i18n'
import { CurrencyDisplay } from '@/features/catalog/components/pricing/CurrencyDisplay'
import { joinSession } from '../api/session'
import type { MerchantPublicSnapshot } from '../types'
import { Inventory } from './Inventory'
import { MerchantPortrait } from './MerchantPortrait'

export function SharedMerchant() {
    const { code = '' } = useParams()
    const { t } = useInterfaceTranslation()
    const [snapshot, setSnapshot] = useState<MerchantPublicSnapshot>()
    const [status, setStatus] = useState('connecting')
    const [attempt, setAttempt] = useState(0)
    useEffect(() => {
        let active = true
        let stop: (() => void) | undefined
        setSnapshot(undefined)
        if (!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(code)) { setStatus('offline'); return }
        void joinSession(code, (data) => { if (active) setSnapshot(data) }, (next) => { if (active) setStatus(next) }).then((cleanup) => { if (active) stop = cleanup; else cleanup() }).catch(() => { if (active) setStatus('offline') })
        return () => { active = false; stop?.() }
    }, [code, attempt])
    return <main className="min-h-0 flex-1 overflow-y-auto p-5 md:p-8">
        <div className="mx-auto max-w-6xl space-y-6">
            <p role="status" className={status === 'online' ? 'text-gold' : 'text-muted'}>{t(status === 'online' ? 'merchant.online' : status === 'connecting' ? 'merchant.connecting' : 'merchant.offline')}</p>
            {status === 'offline' && <button className="secondary-button" onClick={() => setAttempt((value) => value + 1)}>{t('merchant.retry')}</button>}
            {snapshot && <>
                <header className="flex items-center gap-5"><MerchantPortrait photo={snapshot.photo} alt={t('merchant.photoAlt')} className="h-24 w-24 rounded-lg" /><div>
                    <h1 className="font-display text-3xl text-gold">{snapshot.name || t('merchant.unnamed')}</h1>
                    <p className="mt-2 text-muted">{snapshot.location}</p>
                    {(snapshot.species || snapshot.race) && <p><span className="text-gold">{t('merchant.species')}: </span>{SPECIES.some((value) => value === (snapshot.species ?? snapshot.race)) ? t(`merchant.species.${snapshot.species ?? snapshot.race}` as 'merchant.species.Elf') : snapshot.species ?? snapshot.race}</p>}
                    {snapshot.alignment && <p><span className="text-gold">{t('merchant.alignment')}: </span>{ALIGNMENTS.some((value) => value === alignmentValue(snapshot.alignment)) ? t(`merchant.alignment.${alignmentValue(snapshot.alignment)}` as 'merchant.alignment.neutral') : snapshot.alignment}</p>}{snapshot.cash !== undefined && <p>{t('merchant.cash')}: <CurrencyDisplay valueGp={snapshot.cash} />
                    </p>}</div>
                </header>
                <Inventory snapshot={snapshot} />
            </>}
        </div>
    </main>
}
