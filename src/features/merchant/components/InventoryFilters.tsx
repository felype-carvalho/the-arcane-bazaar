import { useEffect, useId, useRef, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { useInterfaceTranslation } from '@/app/i18n'

interface InventoryFiltersProps {
    type: string
    rarity: string
    sort: string
    rarities: string[]
    onChange: (type: string, rarity: string, sort: string) => void
}

export function InventoryFilters({ type, rarity, sort, rarities, onChange }: InventoryFiltersProps) {
    const { t, label } = useInterfaceTranslation()
    const [open, setOpen] = useState(false)
    const container = useRef<HTMLDivElement>(null)
    const trigger = useRef<HTMLButtonElement>(null)
    const first = useRef<HTMLSelectElement>(null)
    const id = useId()
    const active = Number(Boolean(type)) + Number(Boolean(rarity)) + Number(sort !== 'name')
    useEffect(() => {
        if (!open) return
        first.current?.focus()
        const outside = (event: PointerEvent) => {
            if (!container.current?.contains(event.target as Node)) setOpen(false)
        }
        const escape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return
            event.preventDefault()
            event.stopImmediatePropagation()
            setOpen(false)
            trigger.current?.focus()
        }
        document.addEventListener('pointerdown', outside)
        document.addEventListener('keydown', escape, true)
        return () => {
            document.removeEventListener('pointerdown', outside)
            document.removeEventListener('keydown', escape, true)
        }
    }, [open])
    return <div ref={container} className="relative" onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false)
    }}>
        <button ref={trigger} className="secondary-button flex items-center gap-2" aria-expanded={open} aria-haspopup="dialog" aria-controls={id} onClick={() => setOpen((value) => !value)}>
            <SlidersHorizontal size={16} />{t('merchant.filters')}{active > 0 && <span>({active})</span>}
        </button>
        {open && <div id={id} role="dialog" aria-label={t('merchant.filters')} className="absolute right-0 top-full z-40 mt-2 w-64 max-w-[calc(100vw-32px)] space-y-3 rounded-md border border-gold/60 bg-panel-strong p-4 shadow-xl">
            <label className="block text-sm text-gold">{t('merchant.type')}
                <select ref={first} className="field mt-1 w-full" value={type} onChange={(event) => onChange(event.target.value, rarity, sort)}>
                    <option value="">{t('merchant.all')}</option><option value="Magic">{t('merchant.magic')}</option><option value="Common">{t('merchant.common')}</option>
                </select>
            </label>
            <label className="block text-sm text-gold">{t('merchant.rarity')}
                <select className="field mt-1 w-full" value={rarity} onChange={(event) => onChange(type, event.target.value, sort)}>
                    <option value="">{t('merchant.all')}</option>{rarities.map((value) => <option key={value} value={value}>{label(value)}</option>)}
                </select>
            </label>
            <label className="block text-sm text-gold">{t('merchant.sort')}
                <select className="field mt-1 w-full" value={sort} onChange={(event) => onChange(type, rarity, event.target.value)}>
                    <option value="name">{t('merchant.sortName')}</option><option value="price">{t('merchant.sortPrice')}</option>
                </select>
            </label>
            <button className="secondary-button w-full" disabled={!active} onClick={() => onChange('', '', 'name')}>{t('merchant.clearFilters')}</button>
        </div>}
    </div>
}
