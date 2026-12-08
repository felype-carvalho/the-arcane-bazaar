import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect } from 'vitest'
import { Inventory } from './Inventory'
import { createEntry, createMerchant, customItem, publicSnapshot } from '../model/merchant'

describe('merchant inventory table', () => {
    it('filters with keyboard, resets filters and clamps pages when the stock shrinks', async () => {
        const user = userEvent.setup()
        const merchant = createMerchant()
        merchant.inventory = Array.from({ length: 25 }, (_, index) => createEntry({ ...customItem('Item ' + String(index).padStart(2, '0')), type: index === 0 ? 'Magic' : 'Common', rarity: index === 0 ? 'Rare' : 'None' }))
        const view = render(<Inventory snapshot={publicSnapshot(merchant, 'en-US')} />)
        expect(screen.getByRole('table')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Next page' }))
        expect(screen.getByRole('button', { name: 'Item 24' })).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Filters' }))
        const filters = screen.getByRole('dialog', { name: 'Filters' })
        expect(within(filters).getByRole('combobox', { name: 'Type' })).toHaveFocus()
        await user.selectOptions(within(filters).getByRole('combobox', { name: 'Type' }), 'Magic')
        await user.keyboard('{Escape}')
        expect(screen.getByRole('button', { name: 'Filters (1)' })).toHaveFocus()
        expect(screen.getByRole('button', { name: 'Item 00' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Item 24' })).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Filters (1)' }))
        await user.click(screen.getByRole('button', { name: 'Clear filters' }))
        await user.keyboard('{Escape}')
        await user.selectOptions(screen.getByRole('combobox', { name: 'Items per page' }), '10')
        await user.click(screen.getByRole('button', { name: 'Last page' }))
        merchant.inventory = merchant.inventory.slice(0, 1)
        view.rerender(<Inventory snapshot={publicSnapshot(merchant, 'en-US')} />)
        expect(screen.getByRole('button', { name: 'Item 00' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
    })
})
