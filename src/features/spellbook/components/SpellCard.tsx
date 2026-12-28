import { Eye, Flame, Heart, Orbit, RefreshCw, Shield, Skull, Sparkles } from 'lucide-react'
import type { School, Spell } from '../model/spells'
import { useSpellLabels } from '../model/presentation'

const schools = {
    A: [Shield, '#65baff', '#215889'], C: [Orbit, '#bd98ff', '#65348b'],
    D: [Eye, '#68e4da', '#106962'], E: [Heart, '#ff90bd', '#922553'],
    V: [Flame, '#ff8378', '#942d20'], I: [Sparkles, '#ffce70', '#875900'],
    N: [Skull, '#d081ff', '#642280'], T: [RefreshCw, '#74e3a8', '#1b6949'],
} as const

export function SchoolBadge({ school, iconOnly = false }: { school: School; iconOnly?: boolean }) {
    const { label } = useSpellLabels()
    const [Icon, color] = schools[school]
    if (iconOnly) return <Icon size={13} style={{ color }} aria-hidden="true" />
    return <span style={{ color }} className="inline-flex items-center gap-1 rounded-full border border-current/40 px-2 py-1 font-display text-[10px]">
        <Icon size={13} />{label(school)}
    </span>
}

export function SpellCard({ spell }: { spell: Spell }) {
    const { label, measure, level, duration, time } = useSpellLabels()
    const [Icon, , ink] = schools[spell.school]
    const { material, range } = spell
    const reach = measure(label(spell.facets.range[0]))
    const fields = [
        ['time', time(spell, true)], ['range', range.type === 'point' || !range.distance ? reach : label('self') + ' (' + reach + ' · ' + label(range.type) + ')'],
        ['components', spell.facets.components.join(', ')], ['duration', duration(spell)],
    ]
    const body = (blocks: Spell['blocks']) => blocks.map((block, index) => block.type === 'paragraph'
        ? <p key={index}>{measure(block.text)}</p>
        : <table key={index} className="w-full text-left">
            {block.caption && <caption>{measure(block.caption)}</caption>}
            <thead><tr>{block.columns.map((cell, i) => <th key={i}>{measure(cell)}</th>)}</tr></thead>
            <tbody>{block.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j} className="border border-current/40 p-[.15em]">{measure(cell)}</td>)}</tr>)}</tbody>
        </table>)
    return <article className="spell-card" style={{ borderColor: ink }}>
        <header className="text-center font-display" style={{ color: ink }}>
            <Icon className="mx-auto size-[1.55em]" />
            <h2 className="text-[1.5em] font-bold">{spell.name}</h2>
            {level(spell.level)} · {label(spell.school)}{spell.ritual && ' · ' + label('ritual')}
        </header>
        <dl className="my-[.5em] grid grid-cols-2 border-y border-current/40">
            {fields.map(([key, value]) => <div key={key} className="p-[.3em] odd:border-r [&:nth-child(-n+2)]:border-b border-current/30">
                <dt className="font-display text-[.91em] font-bold" style={{ color: ink }}>{label(key)}</dt>
                <dd>{value}</dd>
            </div>)}
        </dl>
        {material && <p className="italic">M · {measure(material.text)}
            {material.cost != null && ' · ' + label('cost') + ' ' + material.cost / 100 + ' ' + label('gold')}
            {material.consume && ' · ' + label(material.consume === 'optional' ? 'optional' : 'consumed')}
        </p>}
        {body(spell.blocks)}
        {spell.upgrades?.map((entry, index) => <section key={index}>
            <strong style={{ color: ink }}>{label(entry.cantrip ? 'upgrade' : 'higher')}</strong>
            {body(entry.blocks)}
        </section>)}
        <footer className="mt-[.6em] border-t pt-[.3em] text-center font-display" style={{ color: ink }}>
            {spell.source} · p. {spell.page} · {spell.facets.edition}
        </footer>
    </article>
}
