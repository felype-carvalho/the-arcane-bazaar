import { Check } from 'lucide-react'
import { SourceChip } from './SourceChip'

interface SourceCheckboxRowProps {
    source: string
    name: string
    checked: boolean
    disabled?: boolean
    onChange: (checked: boolean) => void
}

export function SourceCheckboxRow({ source, name, checked, disabled = false, onChange }: SourceCheckboxRowProps) {
    const opacityClass = `transition-opacity motion-reduce:transition-none ${checked ? 'opacity-100' : 'opacity-50'}`

    return (
        <label className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-sm px-1 py-1 text-xs text-cream ${disabled ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-white/5 hover:text-gold-bright focus-within:text-gold-bright'}`}>
            <span className="relative flex size-4 items-center justify-center">
                <input
                    type="checkbox"
                    className="peer m-0 size-4 cursor-pointer appearance-none rounded-[3px] border border-muted bg-panel-strong checked:border-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright disabled:cursor-not-allowed forced-colors:appearance-auto"
                    checked={checked}
                    disabled={disabled}
                    onChange={(event) => onChange(event.currentTarget.checked)}
                />
                <Check aria-hidden="true" strokeWidth={3} className="pointer-events-none absolute size-3 text-emerald-400 opacity-0 peer-checked:opacity-100 forced-colors:hidden" />
            </span>
            <span className={`truncate ${opacityClass}`} title={name}>{name}</span>
            <span className={`flex ${opacityClass}`}>
                <SourceChip source={source} decorative />
            </span>
        </label>
    )
}
