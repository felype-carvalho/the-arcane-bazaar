import { useRef } from 'react'
import { ChevronDown } from 'lucide-react'
import { useInterfaceTranslation } from '@/app/i18n'
import { Checkbox } from '@/components/ui/Checkbox'

interface SpellFilterMultiSelectProps {
    label: string
    options: { value: string; label: string }[]
    selected: string[]
    onChange: (selected: string[]) => void
}

export function SpellFilterMultiSelect({ label, options, selected, onChange }: SpellFilterMultiSelectProps) {
    const { t } = useInterfaceTranslation()
    const summary = useRef<HTMLElement>(null)
    const selection = options.filter(option => selected.includes(option.value))
    return (
        <details className="group/multiselect" onKeyDown={event => {
            if (event.key !== 'Escape' || !event.currentTarget.open) return
            event.preventDefault()
            event.stopPropagation()
            event.currentTarget.open = false
            summary.current?.focus()
        }}>
            <summary ref={summary}
                className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 rounded border border-border bg-panel-strong px-2.5 py-1.5 text-xs text-cream hover:border-gold/60 focus-visible:outline-2 focus-visible:outline-gold-bright [&::-webkit-details-marker]:hidden">
                <span className="truncate">
                    <span className="sr-only">{label} </span>
                    {selection.length ? selection.map(option => option.label).join(', ') : t('common.all')}
                </span>
                <ChevronDown size={14} className="shrink-0 text-gold transition-transform group-open/multiselect:rotate-180" aria-hidden="true" />
            </summary>
            <div className="mt-1 rounded border border-border bg-panel-strong">
                <div className="arcane-scrollbar max-h-40 space-y-0.5 overflow-y-auto p-1">
                    {options.map(option => (
                        <label key={option.value} className="flex min-h-7 cursor-pointer items-center gap-2 rounded px-1.5 text-xs text-cream hover:bg-white/5">
                            <Checkbox checked={selected.includes(option.value)} onChange={event => onChange(event.currentTarget.checked
                                ? [...selected, option.value]
                                : selected.filter(value => value !== option.value))} />
                            {option.label}
                        </label>
                    ))}
                </div>
                <div className="border-t border-border px-2 py-1">
                    <button type="button" className="rounded px-1 py-1 text-xs text-gold-bright hover:enabled:bg-white/5 disabled:text-muted"
                        disabled={!selected.length} onClick={() => onChange([])}>{t('common.clear')}</button>
                </div>
            </div>
        </details>
    )
}
