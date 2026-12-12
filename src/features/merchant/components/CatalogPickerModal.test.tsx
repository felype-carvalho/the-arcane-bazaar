import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CatalogPickerModal } from './CatalogPickerModal'
import { customItem } from '../model/merchant'

describe('catalog picker', () => {
    it('resolves a family before adding and closes only the nested filter modal on Escape', async () => {
        const user = userEvent.setup()
        const resolved = { ...customItem('Resolved sword'), basePriceGp: 50 }
        const family = { ...customItem('Family'), source: 'XPHB', groupOptions: [{ id: 'version', label: 'Version', source: 'PHB', kind: 'member' as const, rarityOrigin: 'explicit' as const, resolvedItem: resolved }] }
        const add = vi.fn(), close = vi.fn()
        render(<CatalogPickerModal items={[family]} onAdd={add} onClose={close} />)
        expect(within(screen.getByRole('table')).getByText("PHB'24")).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Filters' }))
        const filters = within(screen.getByRole('dialog', { name: 'Filters' }))
        expect(filters.getAllByRole('button', { expanded: true }).map((button) => button.textContent))
            .toEqual(['Item type', 'Category', 'Rarity', 'Source'])
        expect(filters.getAllByRole('button', { name: 'All' })).toHaveLength(2)
        await user.click(filters.getByRole('button', { name: 'Source' }))
        expect(filters.getByRole('button', { name: 'Source', expanded: false })).toBeInTheDocument()
        await user.keyboard('{Escape}')
        expect(close).not.toHaveBeenCalled()
        expect(screen.queryByRole('dialog', { name: 'Filters' })).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Filters' }))
        expect(within(screen.getByRole('dialog', { name: 'Filters' })).getByRole('button', { name: 'Source', expanded: true })).toBeInTheDocument()
        await user.keyboard('{Escape}')
        await user.click(screen.getByRole('button', { name: 'Add Family' }))
        const configuration = screen.getByRole('dialog', { name: 'Variant configuration' })
        expect(within(configuration).getByRole('button', { name: 'Add item' })).toBeDisabled()
        await user.selectOptions(within(configuration).getByRole('combobox'), 'version')
        await user.click(within(configuration).getByRole('button', { name: 'Add item' }))
        expect(add).toHaveBeenCalledWith(resolved, { familyId: family.id, groupId: 'version', baseId: undefined })
        expect(screen.getByRole('dialog', { name: 'Add from catalog' })).toBeInTheDocument()
    })
})
