import { SourceChip } from '@/features/catalog/components/item/SourceChip'
import { useInterfaceTranslation } from '@/app/i18n'
import { BookOpenText, FileDown, X } from 'lucide-react'
import { normalizeSource } from '@/features/catalog/model/sources'
import { useSpellLabels } from '../model/presentation'
import type { Spell } from '../model/spells'
import { SpellName, ViewSpell } from './SpellPreview'

interface Props {
    spells: Spell[]
    enabled: Set<string>
    remove: (id?: string) => void
    preview: () => void
    onClose?: () => void
}

export function SpellbookPanel({ spells, enabled, remove, preview, onClose }: Props) {
    const { t } = useInterfaceTranslation()
    const { label, level } = useSpellLabels()
    return <aside aria-label={label('book')} className="flex h-full min-h-0 flex-col bg-panel">
        <header className="flex items-start justify-between gap-2 border-b border-border px-5 py-4">
            <h2 className="flex items-center gap-2 font-display text-sm uppercase tracking-[0.14em] text-gold">
                <BookOpenText size={16} aria-hidden="true" />{label('book')} ({spells.length})
            </h2>
            {onClose && <button type="button" className="icon-button" aria-label={t('common.closeNamed', { name: label('book') })} onClick={onClose}><X size={18} /></button>}
        </header>
        <div className="arcane-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-4">
            {!spells.length && <p className="p-4 text-center text-sm text-muted">{label('hint')}</p>}
            {[...new Set(spells.map(spell => spell.level))].map(value => {
                const group = spells.filter(spell => spell.level === value)
                return <details open key={value} className="mb-3">
                    <summary className="cursor-pointer rounded bg-white/5 p-2 font-display text-xs font-semibold text-gold-bright">{level(value)} ({group.length})</summary>
                    {group.map(spell => <div key={spell.id} className="flex items-center gap-1 border-b border-border py-2">
                        <div className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><SpellName spell={spell} /><SourceChip source={spell.source} /></span>
                            {!enabled.has(normalizeSource(spell.source)) && <p className="text-xs text-amber-400">{label('disabled')}</p>}
                        </div>
                        <ViewSpell spell={spell} />
                        <button className="icon-button" aria-label={label('remove') + ' ' + spell.name + ' ' + spell.source} onClick={() => remove(spell.id)}><X size={15} /></button>
                    </div>)}
                </details>
            })}
        </div>
        <div className="grid gap-2 border-t border-border p-4">
            <button className="secondary-button" disabled={!spells.length} onClick={() => { if (window.confirm(label('confirm'))) remove() }}>{label('reset')}</button>
            <button className="primary-button" disabled={!spells.length} onClick={preview}><FileDown size={16} />{label('export')}</button>
        </div>
    </aside>
}
