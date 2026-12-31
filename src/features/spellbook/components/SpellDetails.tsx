import { SourceChip } from '@/features/catalog/components/item/SourceChip'
import { getSourceName } from '@/features/catalog/model/sources'
import { useInterfaceTranslation } from '@/app/i18n'
import type { Spell } from '../model/spells'
import { useSpellLabels } from '../model/presentation'
import { SchoolBadge } from './SpellCard'

const headingClass = 'font-display text-sm font-semibold text-gold-bright'

function SpellBlocks({ blocks, measure }: { blocks: Spell['blocks']; measure: (text: string) => string }) {
    return <div className="space-y-4 text-sm leading-[1.85] text-cream">
        {blocks.map((block, index) => block.type === 'paragraph'
            ? <p key={index} className="whitespace-pre-line">{measure(block.text)}</p>
            : <div key={index} className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full border-collapse text-left leading-[1.6]">
                    {block.caption && <caption className="bg-panel-strong px-4 py-3 text-left font-display text-gold-bright">{measure(block.caption)}</caption>}
                    {block.columns.length > 0 && <thead className="bg-panel-strong text-gold-bright"><tr>
                        {block.columns.map((column, columnIndex) => <th key={columnIndex} scope="col" className="border-b border-border px-4 py-2.5 font-semibold">{measure(column)}</th>)}
                    </tr></thead>}
                    <tbody>{block.rows.map((row, rowIndex) => <tr key={rowIndex} className="border-b border-border last:border-b-0">
                        {row.map((cell, cellIndex) => <td key={cellIndex} className="px-4 py-2.5">{measure(cell)}</td>)}
                    </tr>)}</tbody>
                </table>
            </div>)}
    </div>
}

export function SpellDetails({ spell }: { spell: Spell }) {
    const { t, language } = useInterfaceTranslation()
    const { label, measure, level, duration, time } = useSpellLabels()
    const reach = measure(label(spell.facets.range[0]))
    const range = spell.range.type === 'point' || !spell.range.distance
        ? reach : label('self') + ' (' + reach + ' · ' + label(spell.range.type) + ')'
    const fields = [
        [label('time'), time(spell, true)],
        [label('range'), range],
        [label('components'), spell.facets.components.join(', ')],
        [label('duration'), duration(spell)],
    ]
    const classes = [...spell.facets.class].sort((left, right) =>
        label(left).localeCompare(label(right), language))

    return <div className="arcane-scrollbar grid min-h-0 w-[min(1100px,94vw)] grid-cols-[minmax(0,1fr)_minmax(0,2fr)] overflow-y-auto max-[900px]:grid-cols-1">
        <aside className="min-w-0 space-y-6 border-r border-gold/40 bg-catalog p-6 max-[900px]:border-r-0 max-[900px]:border-b max-[601px]:p-5">
            <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-lg font-semibold text-gold-bright">{level(spell.level)}</span>
                <SchoolBadge school={spell.school} />
                {spell.ritual && <span className="rounded-full border border-gold/40 px-2 py-1 text-xs text-gold-bright">{label('ritual')}</span>}
                {spell.concentration && <span className="rounded-full border border-gold/40 px-2 py-1 text-xs text-gold-bright">{label('concentration')}</span>}
            </div>
            <dl className="grid gap-4">
                {fields.map(([name, value]) => <div key={name} className="rounded-lg border border-border bg-panel-strong p-4">
                    <dt className="mb-1 font-display text-xs text-gold-bright">{name}</dt>
                    <dd className="text-sm leading-[1.6] text-cream">{value}</dd>
                </div>)}
            </dl>
            {spell.material && <section className="border-t border-border pt-5">
                <h3 className={headingClass}>M</h3>
                <p className="mt-2 text-sm leading-[1.6] text-cream">{measure(spell.material.text)}</p>
                {spell.material.cost != null && <p className="mt-2 text-xs text-silver">{label('cost')} {spell.material.cost / 100} {label('gold')}</p>}
                {spell.material.consume && <p className="mt-1 text-xs text-silver">{label(spell.material.consume === 'optional' ? 'optional' : 'consumed')}</p>}
            </section>}
            {classes.length > 0 && <section className="border-t border-border pt-5">
                <h3 className={headingClass}>{label('class')}</h3>
                <p className="mt-2 text-sm leading-[1.6] text-cream">{classes.map(label).join(', ')}</p>
            </section>}
            <section className="border-t border-border pt-5">
                <h3 className={headingClass}>{label('source')}</h3>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-cream">
                    <span>{getSourceName(spell.source) ?? spell.source}</span>
                    <SourceChip source={spell.source} />
                </div>
                <p className="mt-2 text-xs text-silver">{label('edition')}: {spell.facets.edition.join(', ')} · {t('item.sourcePage')} {spell.page}</p>
            </section>
        </aside>
        <div className="min-w-0 space-y-7 p-7 max-[601px]:p-5">
            {spell.blocks.length > 0 && <section>
                <h3 className={`${headingClass} mb-4 border-b border-border pb-3`}>{label('description')}</h3>
                <SpellBlocks blocks={spell.blocks} measure={measure} />
            </section>}
            {spell.upgrades?.map((entry, index) => <section key={index}>
                <h3 className={`${headingClass} mb-4 border-b border-border pb-3`}>{label(entry.cantrip ? 'upgrade' : 'higher')}</h3>
                <SpellBlocks blocks={entry.blocks} measure={measure} />
            </section>)}
        </div>
    </div>
}
