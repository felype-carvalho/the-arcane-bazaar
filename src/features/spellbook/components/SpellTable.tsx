import { Diamond, ScrollText, Search } from 'lucide-react'
import { TableSortHeader } from '@/components/ui/TableSortHeader'
import { SourceChip } from '@/features/catalog/components/item/SourceChip'
import type { Spell } from '../model/spells'
import type { Sort, SpellbookState } from '../model/state'
import { useSpellLabels } from '../model/presentation'
import { SchoolBadge } from './SpellCard'
import { SpellName, ViewSpell } from './SpellPreview'

interface SpellTableProps {
    rows: Spell[]
    book: SpellbookState
    change: (next: Partial<SpellbookState>) => void
    toggle: (ids: string[]) => void
}

export function SpellTable({ rows, book, change, toggle }: SpellTableProps) {
    const { label, time } = useSpellLabels()
    const selected = new Set(book.selectedSpellIds)
    const count = rows.filter(row => selected.has(row.id)).length

    function heading(key: Sort, className?: string) {
        const direction = book.sortKey === key ? book.direction : undefined
        return <TableSortHeader label={label(key)} className={className} direction={direction}
            onSort={() => change({ sortKey: key, direction: direction === 'asc' ? 'desc' : 'asc' })} />
    }

    return (
        <div className="arcane-scrollbar min-h-0 flex-1 overflow-auto">
            <table className="w-full border-collapse text-left max-sm:[&_td]:px-2! max-sm:[&_.table-sort]:px-2">
                <thead className="sticky top-0 z-10 bg-panel-strong shadow-[0_1px_0_var(--color-border)]">
                    <tr>
                        <th scope="col" className="w-10 px-3">
                            <input type="checkbox" className="arcane-checkbox" aria-label={label('page')} disabled={!rows.length}
                                ref={node => { if (node) node.indeterminate = count > 0 && count < rows.length }}
                                checked={!!count && count === rows.length} onChange={() => toggle(rows.map(row => row.id))} />
                        </th>
                        {heading('name', 'w-full')}
                        {heading('level')}
                        {heading('school', 'hidden sm:table-cell')}
                        {heading('time', 'hidden md:table-cell')}
                        <th scope="col" className="w-12"><span className="sr-only">{label('view')}</span></th>
                    </tr>
                </thead>
                <tbody>{rows.map(spell => {
                    const checked = selected.has(spell.id)
                    return (
                        <tr key={spell.id} onClick={() => toggle([spell.id])} className={`catalog-row cursor-pointer ${checked ? 'selected' : ''}`}>
                            <td className="px-3!">
                                <input type="checkbox" className="arcane-checkbox" aria-label={spell.name + ' ' + spell.source} checked={checked}
                                    onClick={event => event.stopPropagation()} onChange={() => toggle([spell.id])} />
                            </td>
                            <td>
                                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                    <SpellName spell={spell} />
                                    <span className="inline-flex items-center gap-1.5">
                                        <SourceChip source={spell.source} />
                                        <span className="text-[10px] text-muted">{spell.facets.edition[0]}</span>
                                        {spell.concentration && <Diamond className="text-gold" size={13} aria-label={label('concentration')} />}
                                        {spell.ritual && <ScrollText className="text-gold" size={13} aria-label={label('ritual')} />}
                                    </span>
                                </span>
                            </td>
                            <td className="font-display text-xs font-semibold text-gold-bright">{spell.level || label('cantrip')}</td>
                            <td className="hidden sm:table-cell"><SchoolBadge school={spell.school} /></td>
                            <td className="hidden text-[12px] font-semibold text-cream md:table-cell">{time(spell)}</td>
                            <td className="px-2!"><ViewSpell spell={spell} /></td>
                        </tr>
                    )
                })}</tbody>
            </table>
            {!rows.length && <div className="flex min-h-40 flex-col items-center justify-center px-6 text-center">
                <div className="mb-4 grid size-16 place-items-center rounded-full border border-gold/20 bg-gold/5 text-gold"><Search size={24} /></div>
                <h3 className="font-display text-lg text-cream">{label('empty')}</h3>
            </div>}
        </div>
    )
}
