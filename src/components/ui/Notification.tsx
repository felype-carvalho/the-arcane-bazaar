import type { CSSProperties, Key, ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface NotificationProps {
    text: ReactNode
    textColor: NonNullable<CSSProperties['color']>
    icon: ReactNode
    iconColor?: CSSProperties['color']
    notificationKey?: Key
}

export function Notification({ text, textColor, icon, iconColor, notificationKey }: NotificationProps) {
    return createPortal(
        <div role="status" aria-live="polite" aria-atomic="true" className="pointer-events-none fixed bottom-4 left-4 z-[70] max-w-[calc(100vw-2rem)]">
            {text && <div key={notificationKey} className="flex items-center gap-2 rounded-lg border border-gold/50 bg-panel px-4 py-3 text-sm shadow-lg" style={{ color: textColor }}>
                <span aria-hidden="true" className="shrink-0" style={{ color: iconColor }}>{icon}</span>
                <p className="min-w-0 break-words">{text}</p>
            </div>}
        </div>,
        document.body,
    )
}
