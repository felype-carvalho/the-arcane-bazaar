import { SpellbookRoute } from '@/pages/spellbook/SpellbookRoute'
import { MerchantRoute } from '@/pages/merchant/MerchantRoute'
import { Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { CatalogRoute } from '@/pages/catalog/CatalogRoute'
import { HomePage } from '@/pages/home'

export function AppRoutes() {
    return (
        <Routes>
            <Route element={<AppLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/catalog" element={<CatalogRoute />} />
                <Route path="/spellbook" element={<SpellbookRoute />} />
                <Route path="/merchant/shared/:code" element={<MerchantRoute shared />} />
                <Route path="/merchant" element={<MerchantRoute />} />
            </Route>
        </Routes>
    )
}
