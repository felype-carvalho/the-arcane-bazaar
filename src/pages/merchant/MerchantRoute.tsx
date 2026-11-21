import { lazy, Suspense, Component, type ReactNode } from 'react'
import { useSettings } from '@/features/settings'
import { useInterfaceTranslation } from '@/app/i18n'
const MerchantPage = lazy(() => import('@/features/merchant/components/MerchantPage').then((module) => ({ default: module.MerchantPage })))
const SharedMerchant = lazy(() => import('@/features/merchant/components/SharedMerchant').then((module) => ({ default: module.SharedMerchant })))
function Status({ failed = false }: { failed?: boolean }) {
    const { t } = useInterfaceTranslation()
    return <main className="grid min-h-0 flex-1 place-items-center"><div role="status">{t(failed ? 'merchant.loadError' : 'catalog.loading')}{failed && <button className="secondary-button" onClick={() => window.location.reload()}>{t('merchant.retry')}</button>}</div></main>
}
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false }
    static getDerivedStateFromError() { return { failed: true } }
    render() { return this.state.failed ? <Status failed /> : this.props.children }
}
export function MerchantRoute({ shared = false }: { shared?: boolean }) {
    const { activeProfileId, resetVersion, isReady } = useSettings()
    return <Boundary><Suspense fallback={<Status />}>{isReady ? shared ? <SharedMerchant /> : <MerchantPage key={`${activeProfileId}-${resetVersion}`} /> : <Status />}</Suspense></Boundary>
}
