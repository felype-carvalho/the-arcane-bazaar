import { Component, lazy, Suspense, type ReactNode } from 'react'
import { useInterfaceTranslation } from '@/app/i18n'

const SpellbookPage = lazy(() => import('./SpellbookPage').then((module) => ({ default: module.SpellbookPage })))

function SpellbookStatus({ failed = false }: { failed?: boolean }) {
    const { t } = useInterfaceTranslation()
    return <main className="grid min-h-0 flex-1 place-items-center p-6 text-center" role="status">
        <div>
            <p className="font-display text-sm text-muted">{t(failed ? 'spell.loadError' : 'spell.loading')}</p>
            {failed && <button type="button" className="secondary-button mt-4" onClick={() => window.location.reload()}>{t('common.retry')}</button>}
        </div>
    </main>
}

class SpellbookBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false }

    static getDerivedStateFromError() {
        return { failed: true }
    }

    render() {
        return this.state.failed ? <SpellbookStatus failed /> : this.props.children
    }
}

export function SpellbookRoute() {
    return <SpellbookBoundary><Suspense fallback={<SpellbookStatus />}><SpellbookPage /></Suspense></SpellbookBoundary>
}
