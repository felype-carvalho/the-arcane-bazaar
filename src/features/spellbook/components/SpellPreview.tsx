import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { blueButton } from '@/components/ui/button-variants'
import { Eye } from 'lucide-react'
import type { Spell } from '../model/spells'
import { useSpellLabels } from '../model/presentation'
import { SpellCard } from './SpellCard'
import { Overlay } from './Overlay'

export function SpellName({ spell }: { spell: Spell }) {
    const [anchor, setAnchor] = useState<{ rect: DOMRect; container: HTMLElement }>()
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
    const cancel = () => clearTimeout(timer.current)
    const hide = () => { cancel(); timer.current = setTimeout(() => setAnchor(undefined), 180) }
    useEffect(() => cancel, [])
    useEffect(() => {
        if (!anchor) return
        const close = () => setAnchor(undefined)
        const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') close() }
        document.addEventListener('keydown', escape)
        document.addEventListener('pointerdown', close)
        window.addEventListener('resize', close)
        return () => {
            document.removeEventListener('keydown', escape)
            document.removeEventListener('pointerdown', close)
            window.removeEventListener('resize', close)
        }
    }, [anchor])
    return <span className="font-display text-[13px] font-semibold text-cream" onMouseEnter={event => {
        cancel()
        const rect = event.currentTarget.getBoundingClientRect()
        const container = event.currentTarget.closest('dialog') ?? document.body
        timer.current = setTimeout(() => setAnchor({ rect, container }), 300)
    }} onMouseLeave={hide} onClick={cancel}>
        {spell.name}
        {anchor && createPortal(<div className="fixed z-50 max-h-[90dvh] w-[360px] max-w-[95vw] overflow-auto rounded shadow-2xl"
            style={{ left: Math.max(4, anchor.rect.right + 370 < innerWidth ? anchor.rect.right + 5 : anchor.rect.left - 365),
                top: 5 }}
            ref={node => {
                if (node) node.style.top = Math.max(5, Math.min(anchor.rect.top - 40, innerHeight - node.offsetHeight - 5)) + 'px'
            }}
            onMouseEnter={cancel} onMouseLeave={hide} onPointerDown={event => event.stopPropagation()}
            onClick={event => event.stopPropagation()}>
            <SpellCard spell={spell} />
        </div>, anchor.container)}
    </span>
}

export function ViewSpell({ spell }: { spell: Spell }) {
    const [open, setOpen] = useState(false)
    const { label } = useSpellLabels()
    return <>
        <button type="button" className={`primary-button ${blueButton} p-2!`} aria-label={label('view') + ' ' + spell.name + ' ' + spell.source}
            onClick={event => { event.stopPropagation(); setOpen(true) }}><Eye size={16} /></button>
        {open && <div onClick={event => event.stopPropagation()}>
            <Overlay title={spell.name} close={() => setOpen(false)}>
                <div className="w-[420px] max-w-full overflow-y-auto p-3"><SpellCard spell={spell} /></div>
            </Overlay>
        </div>}
    </>
}
