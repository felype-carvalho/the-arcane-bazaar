import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useSpellLabels } from '../model/presentation'

export function Overlay({ title, close, children, side }: { title: string; close: () => void; children: ReactNode; side?: 'left' | 'right' }) {
    const dialog = useRef<HTMLDialogElement>(null)
    const { label } = useSpellLabels()
    useLayoutEffect(() => {
        const node = dialog.current!
        node.showModal()
        return () => node.close()
    }, [])
    const drawerPlacement = side === 'left' ? 'left-0 right-auto border-r' : 'right-0 left-auto border-l'
    return createPortal(<dialog ref={dialog} aria-label={title} onCancel={event => { event.preventDefault(); event.stopPropagation(); close() }}
        onClick={event => { if (event.target === event.currentTarget) close() }}
        className={side
            ? `fixed inset-y-0 m-0 h-dvh max-h-none w-[min(390px,92vw)] max-w-none border-gold/40 bg-panel text-cream shadow-2xl backdrop:bg-black/70 ${drawerPlacement}`
            : 'm-auto max-h-[94dvh] max-w-[96vw] rounded-lg border border-gold/50 bg-panel text-cream shadow-2xl backdrop:bg-black/70'}>
        {side ? children :
        <div className="flex max-h-[92dvh] flex-col">
            <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-2 font-display text-gold-bright">
                {title}<button className="icon-button" aria-label={label('close')} onClick={close}><X size={17} /></button>
            </div>
            {children}
        </div>}
    </dialog>, document.body)
}
