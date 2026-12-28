import { useInterfaceTranslation } from '@/app/i18n'

interface TableSortHeaderProps {
    label: string
    direction?: 'asc' | 'desc'
    className?: string
    onSort: () => void
}

export function TableSortHeader({ label, direction, className, onSort }: TableSortHeaderProps) {
    const { t } = useInterfaceTranslation()
    return (
        <th className={className} scope="col" aria-sort={direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : undefined}>
            <button type="button" className="table-sort" onClick={onSort} aria-label={t('catalog.sortBy', { name: label })}>
                {label}
                <span aria-hidden="true" className={direction ? 'text-gold-bright' : 'text-muted'}>{direction === 'asc' ? '▲' : direction === 'desc' ? '▼' : '⇅'}</span>
            </button>
        </th>
    )
}
