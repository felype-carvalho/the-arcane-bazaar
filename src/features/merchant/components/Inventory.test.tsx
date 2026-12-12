import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { Inventory } from './Inventory'
import { createEntry, createMerchant, customItem, publicSnapshot } from '../model/merchant'

describe('merchant inventory table', () => {
    it('allows editing catalog snapshots and sorts quantity without exposing mutations to players', async () => {
        const user = userEvent.setup()
        const merchant = createMerchant()
        merchant.inventory = [createEntry(customItem('Alpha')), { ...createEntry(customItem('Beta')), quantity: 3 }]
        const editor = { entries: merchant.inventory, onChange: vi.fn(), onEdit: vi.fn(), onRemove: vi.fn() }
        const view = render(<Inventory snapshot={publicSnapshot(merchant, 'en-US')} editor={editor} />)
        expect(screen.getAllByRole('button', { name: 'Edit item' })).toHaveLength(2)
        await user.click(screen.getAllByRole('button', { name: 'Edit item' })[0])
        expect(editor.onEdit).toHaveBeenCalledWith(merchant.inventory[0])
        await user.click(screen.getByRole('button', { name: /Quantity/ }))
        await user.click(screen.getByRole('button', { name: /Quantity/ }))
        expect(screen.getAllByRole('row')[1]).toHaveTextContent('Beta')
        expect(screen.queryByText('Description')).not.toBeInTheDocument()
        view.rerender(<Inventory snapshot={publicSnapshot(merchant, 'en-US')} />)
        expect(screen.queryByRole('button', { name: 'Edit item' })).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Remove item' })).not.toBeInTheDocument()
        expect(screen.getAllByRole('button', { name: 'Details' })).toHaveLength(2)
    })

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
        expect(filters).toHaveFocus()
        await user.click(within(filters).getByRole('radio', { name: 'Magic' }))
        await user.keyboard('{Escape}')
        expect(screen.getByRole('button', { name: 'Filters (1)' })).toHaveFocus()
        expect(screen.getByRole('button', { name: 'Item 00' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Item 24' })).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Filters (1)' }))
        await user.click(screen.getByRole('button', { name: 'Clear all filters' }))
        await user.keyboard('{Escape}')
        await user.selectOptions(screen.getByRole('combobox', { name: 'Items per page' }), '10')
        await user.click(screen.getByRole('button', { name: 'Last page' }))
        merchant.inventory = merchant.inventory.slice(0, 1)
        view.rerender(<Inventory snapshot={publicSnapshot(merchant, 'en-US')} />)
        expect(screen.getByRole('button', { name: 'Item 00' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
    })
})
