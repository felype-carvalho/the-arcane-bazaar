import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi } from 'vitest'
import { SettingsProvider } from '@/features/settings'
import { MerchantRoute } from '@/pages/merchant/MerchantRoute'
import { customItem } from '../model/merchant'
vi.mock('@/features/catalog/api/catalog', () => ({ getItems: async () => [customItem('Rope')] }))

describe('merchant editor', () => {
    it('persists a custom inventory and identity across reloads and preserves zero prices', async () => {
        const user = userEvent.setup()
        const tree = () => <MemoryRouter><SettingsProvider><MerchantRoute /></SettingsProvider></MemoryRouter>
        const view = render(tree())
        await user.click(await screen.findByRole('button', { name: 'New merchant' }))
        await user.click(screen.getByRole('button', { name: 'Join with a code' }))
        const joinDialog = screen.getByRole('dialog', { name: 'Join with a code' })
        expect(joinDialog).toBeInTheDocument()
        await user.keyboard('{Escape}')
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Generate identity' }))
        expect(screen.getByRole('combobox', { name: 'Species' })).not.toHaveValue('')
        expect(screen.getByRole('combobox', { name: 'Alignment' })).not.toHaveValue('')
        await user.clear(screen.getByRole('textbox', { name: 'Name' }))
        await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Mira')
        await user.selectOptions(screen.getByRole('combobox', { name: 'Alignment' }), 'neutralGood')
        await user.clear(screen.getByRole('combobox', { name: 'Species' }))
        await user.type(screen.getByRole('combobox', { name: 'Species' }), 'Elf')
        await user.click(screen.getByRole('button', { name: 'Stock generator' }))
        expect(screen.getByRole('dialog', { name: 'Stock generator' })).toBeInTheDocument()
        await user.keyboard('{Escape}')
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'New custom item' }))
        await user.type(screen.getAllByRole('textbox', { name: 'Name' })[1], 'Custom sword')
        await user.clear(screen.getByRole('spinbutton', { name: 'Quantity' }))
        await user.type(screen.getByRole('spinbutton', { name: 'Final price (GP)' }), '0')
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved locally'))
        view.unmount()
        render(tree())
        await waitFor(() => expect(screen.getAllByRole('textbox', { name: 'Name' })[0]).toHaveValue('Mira'))
        expect(screen.getAllByRole('textbox', { name: 'Name' })[1]).toHaveValue('Custom sword')
        expect(screen.getByRole('combobox', { name: 'Alignment' })).toHaveValue('neutralGood')
        expect(screen.getByRole('combobox', { name: 'Species' })).toHaveValue('Elf')
        expect(screen.getByRole('spinbutton', { name: 'Final price (GP)' })).toHaveValue(0)
    })
})
