import { Checkbox } from '@/components/ui/Checkbox'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Printer } from 'lucide-react'
import { useSpellLabels } from '../model/presentation'
import type { Spell } from '../model/spells'
import { formats, paginate, type Placement } from '../model/print-layout'
import { SpellCard } from './SpellCard'
import { Overlay } from './Overlay'

function Sheet({ cards, marks, mono }: { cards: Placement[]; marks: boolean; mono: boolean }) {
    return <div className={'spell-sheet' + (mono ? ' spell-mono' : '')}>
        {cards.map(({ spell, column, row, width, height }) => <div key={spell.id} className={'spell-slot' + (marks ? ' spell-marks' : '')}
            style={{ gridColumn: (column + 1) + ' / span ' + width, gridRow: (row + 1) + ' / span ' + height }}>
            <SpellCard spell={spell} />
        </div>)}
    </div>
}

export function SpellPrintPreview({ spells, close }: { spells: Spell[]; close: () => void }) {
    const { label } = useSpellLabels()
    const probe = useRef<HTMLDivElement>(null)
    const [layout, setLayout] = useState<{ pages: Placement[][]; errors: string[] }>()
    const [page, setPage] = useState(0)
    const [marks, setMarks] = useState(true)
    const [mono, setMono] = useState(false)
    useEffect(() => {
        let active = true
        async function measure() {
            await document.fonts.ready
            if (!active || !probe.current) return
            const slots = Array.from(probe.current.querySelectorAll<HTMLElement>('.spell-slot'))
            const sizes = spells.map(() => -1)
            for (const [index, [width, height]] of formats.entries()) {
                slots.forEach((slot, i) => {
                    if (sizes[i] !== -1) return
                    slot.style.width = width * 63 + 'mm'
                    slot.style.height = height * 88 + 'mm'
                })
                slots.forEach((slot, i) => {
                    if (sizes[i] !== -1) return
                    const card = slot.firstElementChild!
                    if (card.scrollHeight <= card.clientHeight && card.scrollWidth <= card.clientWidth) sizes[i] = index
                })
            }
            const errors = spells.filter((_, i) => sizes[i] < 0).map(spell => spell.name + ' (' + spell.source + ')')
            setLayout({ errors, pages: errors.length ? [] : paginate(spells.map((spell, i) => ({ spell, size: sizes[i] }))) })
        }
        void measure()
        return () => { active = false }
    }, [spells])
    const pages = layout?.pages ?? []
    return <Overlay title={label('preview')} close={close}>
        <div className="flex w-[850px] max-w-[94vw] flex-wrap items-center justify-center gap-3 p-3 text-xs">
            <label className="inline-flex items-center gap-2"><Checkbox checked={marks} onChange={event => setMarks(event.currentTarget.checked)} /> {label('marks')}</label>
            <label className="inline-flex items-center gap-2"><Checkbox checked={mono} onChange={event => setMono(event.currentTarget.checked)} /> {label('mono')}</label>
            <button className="icon-button" disabled={!page} onClick={() => setPage(page - 1)} aria-label="−"><ChevronLeft size={15} /></button>
            {pages.length ? page + 1 : 0} / {pages.length}
            <button className="icon-button" disabled={page + 1 >= pages.length} onClick={() => setPage(page + 1)} aria-label="+"><ChevronRight size={15} /></button>
            <button className="primary-button" disabled={!pages.length} onClick={() => window.print()}><Printer size={15} />{label('print')}</button>
            <p className="w-full text-center text-muted">{label('instructions')}</p>
        </div>
        {!layout && <div role="status" className="p-4">{label('loading')}
            <div ref={probe} className="invisible fixed left-0 top-0 h-0 overflow-hidden" aria-hidden>
                {spells.map(spell => <div className="spell-slot" key={spell.id}><SpellCard spell={spell} /></div>)}
            </div>
        </div>}
        {!!layout?.errors.length && <p role="alert" className="overflow-auto p-4 text-red-300">{label('overflow')} {layout.errors.join(', ')}</p>}
        {!!pages.length && <>
            <div className="spell-preview overflow-auto bg-black/30 p-3">
                <Sheet cards={pages[page]} marks={marks} mono={mono} />
            </div>
            {createPortal(<div className="spell-print">{pages.map((cards, i) => <Sheet key={i} cards={cards} marks={marks} mono={mono} />)}</div>, document.body)}
        </>}
    </Overlay>
}
