import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CustomItemModal } from './CustomItemModal'
import { createEntry, customItem } from '../model/merchant'

describe('complete merchant item editor', () => {
    it('edits catalog clones, preserves advanced data and cancels without saving', async () => {
        const user = userEvent.setup()
        const original = { ...customItem('Catalog sword'), type: 'Magic' as const, rarity: 'Artifact' as const, weaponInformation: [{ label: 'Base Damage', value: '1d8' }], descriptionBlocks: [{ type: 'table' as const, columns: ['Roll'], rows: [['1']] }] }
        const entry = createEntry(original)
        const save = vi.fn(), close = vi.fn()
        render(<CustomItemModal entry={entry} editing onSave={save} onClose={close} />)
        const dialog = screen.getByRole('dialog')
        expect(within(dialog).getByRole('combobox', { name: 'Rarity' })).toHaveValue('Artifact')
        fireEvent.change(within(dialog).getByRole('textbox', { name: 'Name' }), { target: { value: 'Changed sword' } })
        await user.click(screen.getByText('Advanced Settings'))
        expect(screen.getByDisplayValue('1d8')).toBeInTheDocument()
        fireEvent.change(screen.getByDisplayValue('1d8'), { target: { value: '2d8' } })
        await user.click(screen.getByRole('button', { name: 'Save item' }))
        expect(save).toHaveBeenCalledOnce()
        expect(save.mock.calls[0][0].item.weaponInformation[0].value).toBe('2d8')
        expect(save.mock.calls[0][0].item.descriptionBlocks).toEqual(original.descriptionBlocks)
        expect(entry.item.name).toBe('Catalog sword')
        expect(entry.item.weaponInformation?.[0].value).toBe('1d8')
        await user.keyboard('{Escape}')
        expect(close).toHaveBeenCalledOnce()
        expect(save).toHaveBeenCalledOnce()
    })

    it('removes one table row and saves the other rows and column headings', async () => {
        const user = userEvent.setup()
        const table = { type: 'table' as const, caption: 'Results', columns: ['Roll', 'Result'], rows: [['1', 'Copper'], ['2', 'Silver']] }
        const entry = createEntry({ ...customItem('Prize table'), descriptionBlocks: [table] }, true)
        const save = vi.fn()
        render(<CustomItemModal entry={entry} editing onSave={save} onClose={vi.fn()} />)

        await user.click(screen.getByText('Advanced Settings'))
        expect(screen.getByRole('heading', { name: 'Table' })).toBeInTheDocument()
        const [, firstRow] = within(screen.getByRole('table')).getAllByRole('row')
        await user.click(within(firstRow).getByRole('button', { name: 'Remove row' }))
        await user.click(screen.getByRole('button', { name: 'Save item' }))
        expect(save).toHaveBeenCalledWith(expect.objectContaining({
            item: expect.objectContaining({ descriptionBlocks: [{ ...table, rows: [['2', 'Silver']] }] }),
        }))
    })
})
