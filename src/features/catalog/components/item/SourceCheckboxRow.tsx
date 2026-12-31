import { Checkbox } from '@/components/ui/Checkbox'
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
            <Checkbox checked={checked} disabled={disabled} onChange={event => onChange(event.currentTarget.checked)} />
            <span className={`truncate ${opacityClass}`} title={name}>{name}</span>
            <span className={`flex ${opacityClass}`}>
                <SourceChip source={source} decorative />
            </span>
        </label>
    )
}
