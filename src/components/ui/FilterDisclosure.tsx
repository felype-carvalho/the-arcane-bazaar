import { ChevronDown } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'

interface FilterDisclosureProps {
    title: string
    defaultOpen?: boolean
    contentClassName: string
    children: ReactNode
}

export function FilterDisclosure({ title, defaultOpen = false, contentClassName, children }: FilterDisclosureProps) {
    const [open, setOpen] = useState(defaultOpen)
    const contentId = useId()
    return (
        <fieldset className="mt-5 border-b border-border/70 pb-4 last:border-b-0">
            <legend className="w-full">
                <button
                    type="button"
                    className="flex w-full items-center justify-between font-display text-[12px] uppercase tracking-[0.14em] text-gold"
                    aria-expanded={open}
                    aria-controls={contentId}
                    onClick={() => setOpen(current => !current)}
                >
                    {title}
                    <ChevronDown aria-hidden="true" size={12} className={`transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
                </button>
            </legend>
            <div id={contentId} className={contentClassName} hidden={!open}>{children}</div>
        </fieldset>
    )
}
