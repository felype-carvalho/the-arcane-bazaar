import { useInterfaceTranslation } from '@/app/i18n'
import { useEffect, useMemo, useState } from 'react'
import { BookOpenText, Filter } from 'lucide-react'
import { useSettings } from '@/features/settings'
import { normalizeSource } from '@/features/catalog/model/sources'
import { Pagination } from '@/features/catalog/components/listing/Pagination'
import { initialBook, type SpellbookState } from '@/features/spellbook/model/state'
import { spells, searchSpells, selectedSpells } from '@/features/spellbook/model/spells'
import { useSpellLabels } from '@/features/spellbook/model/presentation'
import { SpellFilters } from '@/features/spellbook/components/SpellFilters'
import { SpellTable } from '@/features/spellbook/components/SpellTable'
import { SpellbookPanel } from '@/features/spellbook/components/SpellbookPanel'
import { SpellPrintPreview } from '@/features/spellbook/components/SpellPrintPreview'
import { Overlay } from '@/features/spellbook/components/Overlay'
import '@/features/spellbook/spellbook.css'

export function SpellbookPage() {
    const { activeProfileId, resetVersion, isReady } = useSettings()
    const { label } = useSpellLabels()
    return isReady ? <Workspace key={activeProfileId + ':' + resetVersion} /> : <p>{label('loading')}</p>
}

function Workspace() {
    const { profiles, activeProfileId, settings, updateSpellbook, error } = useSettings()
    const { label } = useSpellLabels()
    const { number } = useInterfaceTranslation()
    const book = profiles.find(profile => profile.id === activeProfileId)?.spellbook ?? initialBook
    const [page, setPage] = useState(1)
    const [overlay, setOverlay] = useState<'filters' | 'book' | 'print'>()
    const enabled = useMemo(() => new Set(settings.selectedSources.map(normalizeSource)), [settings.selectedSources])
    const available = useMemo(() => spells.filter(spell => enabled.has(normalizeSource(spell.source))), [enabled])
    const selected = useMemo(() => selectedSpells(book.selectedSpellIds), [book.selectedSpellIds])
    const results = searchSpells(available, book, label)
    const totalPages = Math.max(1, Math.ceil(results.length / book.pageSize))
    const current = Math.min(page, totalPages)
    const start = (current - 1) * book.pageSize
    const rows = results.slice(start, start + book.pageSize)
    function change(next: Partial<SpellbookState>) {
        if (!next.selectedSpellIds) setPage(1)
        updateSpellbook({ ...book, ...next })
    }
    function toggle(ids: string[]) {
        const selection = new Set(book.selectedSpellIds)
        const remove = ids.every(id => selection.has(id))
        for (const id of ids) {
            if (remove) selection.delete(id)
            else selection.add(id)
        }
        change({ selectedSpellIds: [...selection] })
    }
    const closeOverlay = () => setOverlay(undefined)
    const filterProps = { available, book, change }
    const bookProps = {
        spells: selected, enabled,
        preview: () => setOverlay('print'),
        remove: (id?: string) => id ? toggle([id]) : change({ selectedSpellIds: [] }),
    }

    useEffect(() => {
        if (overlay !== 'filters' && overlay !== 'book') return
        const desktop = window.matchMedia(overlay === 'filters' ? '(min-width: 64rem)' : '(min-width: 80rem)')
        const closeOnDesktop = () => { if (desktop.matches) setOverlay(undefined) }
        desktop.addEventListener('change', closeOnDesktop)
        return () => desktop.removeEventListener('change', closeOnDesktop)
    }, [overlay])

    return (
        <div className="flex min-h-0 flex-1">
            <div className="hidden w-[270px] shrink-0 border-r border-border lg:block">
                <SpellFilters {...filterProps} />
            </div>
            <main className="flex min-w-0 flex-1 flex-col bg-catalog">
                <div className="flex min-h-12 items-center justify-between gap-2 border-b border-border bg-panel px-3 xl:hidden">
                    <button type="button" className="secondary-button lg:hidden" onClick={() => setOverlay('filters')}>
                        <Filter size={14} />{label('filters')}
                    </button>
                    <span className="text-[10px] text-muted">{number(results.length)} {label('resultCount')}</span>
                    <button type="button" className="secondary-button" onClick={() => setOverlay('book')}>
                        <BookOpenText size={14} />{label('book')} ({selected.length})
                    </button>
                </div>
                {error && <p role="alert" className="p-2 text-amber-300">{error}</p>}
                <SpellTable key={current} rows={rows} book={book} change={change} toggle={toggle} />
                <Pagination spells page={current} totalPages={totalPages} totalItems={results.length} start={start + 1} end={start + rows.length}
                    pageSize={book.pageSize} onPage={setPage} onPageSizeChange={pageSize => change({ pageSize })} />
            </main>
            <div className="hidden w-[360px] shrink-0 border-l border-border xl:block">
                <SpellbookPanel {...bookProps} />
            </div>
            {overlay === 'filters' && <Overlay title={label('filters')} close={closeOverlay} side="left">
                <SpellFilters {...filterProps} onClose={closeOverlay} />
            </Overlay>}
            {overlay === 'book' && <Overlay title={label('book')} close={closeOverlay} side="right">
                <SpellbookPanel {...bookProps} onClose={closeOverlay} />
            </Overlay>}
            {overlay === 'print' && <SpellPrintPreview spells={selected} close={closeOverlay} />}
        </div>
    )
}
