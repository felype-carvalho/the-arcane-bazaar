import { useInterfaceTranslation } from '@/app/i18n'
import { ChevronDown } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { getSourceName, normalizeSource, SOURCE_DEFINITIONS, SOURCE_GROUPS, type SourceEdition, type SourceGroup } from '../../model/sources'
import { SourceCheckboxRow } from '../item/SourceCheckboxRow'
import { formatSourceLabel, SourceChip } from '../item/SourceChip'

const SOURCE_EDITIONS: readonly SourceEdition[] = ['5.5e', '5e']
const SOURCE_GROUP_KEYS = {
    core: 'sources.groups.core',
    setting: 'sources.groups.setting',
    'setting-alt': 'sources.groups.settingAlternative',
    supplement: 'sources.groups.supplement',
    'supplement-alt': 'sources.groups.supplementAlternative',
} as const satisfies Record<SourceGroup, string>

const sourceDefinitions = new Map(SOURCE_DEFINITIONS.map((definition) => [normalizeSource(definition.source), definition]))
const sourceNameOrder = new Intl.Collator('en-US', { sensitivity: 'base' })

interface SourceFilterSelection {
    options: readonly string[]
    selectedSources: ReadonlySet<string>
    onSelect: (source: string) => void
    onSetAll: (selected: boolean) => void
    onSetEdition?: (sources: readonly string[], selected: boolean) => void
}

export function SourceFilterSection({ options, selected, noSourcesSelected, onSelect, onSetAll, onSetEdition }: {
    options: readonly string[]
    selected: readonly string[]
    noSourcesSelected?: true
    onSelect: (source: string) => void
    onSetAll?: (selected: boolean) => void
    onSetEdition?: SourceFilterSelection['onSetEdition']
}) {
    const { t } = useInterfaceTranslation()
    const merchantLayout = !onSetAll
    const [isOpen, setIsOpen] = useState(merchantLayout)
    const optionsId = `filter-sources-${useId()}-options`
    const implicitAll = selected.length === 0 && !noSourcesSelected
    const selectedSources = new Set((onSetAll && implicitAll ? options : selected).map(normalizeSource))
    const merchantOptions = merchantLayout ? [...options].sort((left, right) =>
        sourceNameOrder.compare(formatSourceLabel(left), formatSourceLabel(right)) || left.localeCompare(right, 'en-US')) : []

    return (
        <fieldset className="mt-5 min-w-0 border-b border-border/70 pb-4 last:border-b-0">
            <legend className="w-full">
                <button
                    type="button"
                    className="flex w-full items-center justify-between font-display text-[12px] uppercase tracking-[0.14em] text-gold"
                    aria-expanded={isOpen}
                    aria-controls={optionsId}
                    onClick={() => setIsOpen((current) => !current)}
                >
                    {t("filters.source")}<ChevronDown size={12} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
            </legend>
            <div id={optionsId} className={merchantLayout ? 'mt-3 flex flex-wrap items-center gap-2' : 'mt-3 space-y-3'} hidden={!isOpen}>
                {onSetAll ? isOpen && (
                    <CatalogSourceOptions options={options} selectedSources={selectedSources} onSelect={onSelect} onSetAll={onSetAll} onSetEdition={onSetEdition} />
                ) : (
                    <>
                        <button type="button" className="category-chip" aria-pressed={selected.length === 0} onClick={() => onSelect('All')}>
                            {t("common.all")}
                        </button>
                        {merchantOptions.map((source) => (
                            <SourceChip key={source} source={source} selected={selectedSources.has(normalizeSource(source))} onSelectedChange={() => onSelect(source)} />
                        ))}
                    </>
                )}
            </div>
        </fieldset>
    )
}

function CatalogSourceOptions({ options, selectedSources, onSelect, onSetAll, onSetEdition }: SourceFilterSelection) {
    const { t } = useInterfaceTranslation()
    const sources = options.map((source) => {
        const code = normalizeSource(source)
        const definition = sourceDefinitions.get(code)
        return { source, code, definition, name: definition?.name ?? getSourceName(source) ?? formatSourceLabel(source) }
    }).sort((left, right) => sourceNameOrder.compare(left.name, right.name) || left.code.localeCompare(right.code, 'en-US'))
    const editions = SOURCE_EDITIONS.map((edition) => ({
        edition,
        groups: SOURCE_GROUPS.map((group) => ({
            group,
            sources: sources.filter(({ definition }) => definition?.edition === edition && definition.group === group),
        })).filter(({ sources }) => sources.length > 0),
    })).filter(({ groups }) => groups.length > 0)
    const ungroupedSources = sources.filter(({ definition }) => !definition)
    const selectedCount = sources.filter(({ code }) => selectedSources.has(code)).length

    const renderSource = ({ source, code, name }: typeof sources[number]) => (
        <SourceCheckboxRow key={source} source={source} name={name} checked={selectedSources.has(code)} onChange={() => onSelect(source)} />
    )

    return <>
        <div className="grid grid-cols-2 gap-2">
            <button
                type="button"
                className="min-h-8 rounded border border-gold/60 bg-gold/10 px-1.5 py-1 text-xs font-semibold text-gold-bright hover:enabled:bg-gold/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright disabled:opacity-50"
                disabled={selectedCount === sources.length}
                onClick={() => onSetAll(true)}
            >
                {t("filters.selectAllSources")}
            </button>
            <button
                type="button"
                className="min-h-8 rounded border border-border bg-panel-strong px-1.5 py-1 text-xs font-semibold text-cream hover:enabled:border-gold/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright disabled:opacity-50"
                disabled={selectedCount === 0}
                onClick={() => onSetAll(false)}
            >
                {t("filters.clearAllSources")}
            </button>
        </div>
        {editions.map(({ edition, groups }) => {
            const entries = groups.flatMap(group => group.sources)
            const count = entries.filter(({ code }) => selectedSources.has(code)).length
            return (
                <SourceDisclosure key={edition} title={edition} edition control={onSetEdition && (
                    <input type="checkbox" className="arcane-checkbox shrink-0" aria-label={edition}
                        checked={count === entries.length}
                        ref={node => { if (node) node.indeterminate = count > 0 && count < entries.length }}
                        onChange={event => onSetEdition(entries.map(({ source }) => source), event.currentTarget.checked)} />
                )}>
                    {groups.map(({ group, sources }) => (
                        <SourceDisclosure key={group} title={t(SOURCE_GROUP_KEYS[group])}>
                            {sources.map(renderSource)}
                        </SourceDisclosure>
                    ))}
                </SourceDisclosure>
            )
        })}
        {ungroupedSources.length > 0 && <div className="border-t border-border/70 pt-2">{ungroupedSources.map(renderSource)}</div>}
    </>
}

function SourceDisclosure({ title, edition = false, control, children }: { title: string; edition?: boolean; control?: ReactNode; children: ReactNode }) {
    const [isOpen, setIsOpen] = useState(edition)
    const contentId = `source-group-${useId()}`

    return (
        <fieldset className={edition ? 'min-w-0 rounded border border-border/70 bg-panel-strong/40' : 'min-w-0 border-t border-border/60'}>
            <legend className="sr-only">{title}</legend>
            <div className={control ? "flex items-center pl-2" : undefined}>
                {control}
                <button
                    type="button"
                    className={`flex min-h-7 w-full items-center justify-between gap-2 px-2 py-1 text-left font-semibold hover:bg-white/5 hover:text-gold-bright focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-bright ${edition ? 'font-display text-xs text-gold' : 'text-[11px] text-muted'}`}
                    aria-expanded={isOpen}
                    aria-controls={contentId}
                    onClick={() => setIsOpen((current) => !current)}
                >
                    {title}<ChevronDown aria-hidden="true" size={12} className={`shrink-0 transition-transform motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} />
                </button>
            </div>
            <div id={contentId} className={edition ? undefined : 'px-1 pb-1'} hidden={!isOpen}>
                {children}
            </div>
        </fieldset>
    )
}
