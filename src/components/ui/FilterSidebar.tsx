import { Search, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useInterfaceTranslation } from '@/app/i18n'

interface FilterSidebarProps {
    regionLabel: string
    searchLabel: string
    placeholder: string
    search: string
    onSearch: (value: string) => void
    onClear: () => void
    onClose?: () => void
    inset?: boolean
    searchable?: boolean
    children: ReactNode
}

export function FilterSidebar({ regionLabel, searchLabel, placeholder, search, onSearch, onClear, onClose, inset, searchable, children }: FilterSidebarProps) {
    const { t } = useInterfaceTranslation()
    return (
        <aside className="flex h-full min-h-0 flex-col bg-panel" aria-label={regionLabel}>
            {!inset && <div className="flex items-start justify-between border-b border-border px-5 py-4">
                <h2 className="font-display text-sm uppercase tracking-[0.14em] text-gold">{t('catalog.filters')}</h2>
                {onClose && <button type="button" className="icon-button" onClick={onClose} aria-label={t('filters.close')}><X size={18} /></button>}
            </div>}
            <div className="arcane-scrollbar relative min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 py-4">
                <label className="relative block">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-violet-300" size={15} />
                    <span className="sr-only">{searchLabel}</span>
                    <input
                        type={searchable ? 'search' : 'text'}
                        value={search}
                        onChange={event => onSearch(event.target.value)}
                        className="field search-field h-10 w-full text-xs"
                        placeholder={placeholder}
                    />
                </label>
                {children}
            </div>
            <div className="border-t border-border p-4">
                <button type="button" className="primary-button w-full" onClick={onClear}><X size={14} /> {t('filters.clearAll')}</button>
            </div>
        </aside>
    )
}
