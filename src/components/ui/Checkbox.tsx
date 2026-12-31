import { Check, Minus } from 'lucide-react'
import type { ComponentPropsWithoutRef } from 'react'

interface CheckboxProps extends Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'className' | 'role'> {
    indeterminate?: boolean
}

export function Checkbox({ indeterminate = false, ...props }: CheckboxProps) {
    return (
        <span className="relative inline-flex size-4 shrink-0 items-center justify-center align-middle has-disabled:opacity-60">
            <input
                {...props}
                type="checkbox"
                ref={input => { if (input) input.indeterminate = indeterminate }}
                className="peer m-0 size-4 cursor-pointer appearance-none rounded-[3px] border border-muted bg-panel-strong checked:border-emerald-400 indeterminate:border-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright disabled:cursor-not-allowed forced-colors:appearance-auto"
            />
            <Check aria-hidden="true" strokeWidth={3} className="pointer-events-none absolute size-3 text-emerald-400 opacity-0 peer-checked:opacity-100 peer-indeterminate:hidden forced-colors:hidden" />
            <Minus aria-hidden="true" strokeWidth={3} className="pointer-events-none absolute hidden size-3 text-emerald-400 peer-indeterminate:block forced-colors:hidden" />
        </span>
    )
}
