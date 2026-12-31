import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ITEM_FIXTURES } from '../test/fixtures/items'
import { getSourceName } from '../model/sources'
import { Catalog } from './Catalog'

vi.mock('../api/catalog', async () => {
    const { ITEM_FIXTURES: fixtures } = await import('../test/fixtures/items')
    return {
        getItems: async () => [
            ...Array.from({ length: 21 }, (_, index) => ({ ...fixtures[0], id: `relic-${index}`, name: `Relic ${index}`, source: 'DMG' })),
            { ...fixtures[0], id: 'modern', name: 'Modern Relic', source: 'XDMG' },
            { ...fixtures[0], id: 'mundane-dmg', name: 'DMG Gear', type: 'Common', source: 'DMG' },
            { ...fixtures[0], id: 'mundane-phb', name: 'PHB Gear', type: 'Common', source: 'PHB' },
        ],
    }
})

async function openSources(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByRole('table')
    const toggle = screen.getByRole('button', { name: 'Source' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(toggle)
    return screen.getByRole('group', { name: 'Source' })
}

describe('catalog source filters', () => {
    it('starts with all sources checked and supports bulk selection without changing search or page size', async () => {
        const user = userEvent.setup()
        render(<Catalog />)
        const sources = await openSources(user)
        const legacyCore = within(within(sources).getByRole('group', { name: '5e' })).getByRole('group', { name: 'Core' })
        await user.click(within(legacyCore).getByRole('button', { name: 'Core' }))
        const legacyOptions = within(legacyCore).getAllByRole('checkbox')
        expect(legacyOptions).toHaveLength(2)
        expect(legacyOptions[0]).toHaveAccessibleName(getSourceName('DMG'))
        expect(legacyOptions[1]).toHaveAccessibleName(getSourceName('PHB'))
        legacyOptions.forEach((option) => expect(option).toBeChecked())
        expect(within(sources).queryByRole('group', { name: '5.5e' })).not.toBeInTheDocument()
        await user.click(screen.getByRole('radio', { name: 'Magic' }))
        expect(within(sources).queryByRole('checkbox', { name: getSourceName('PHB') })).not.toBeInTheDocument()
        const modernCore = within(within(sources).getByRole('group', { name: '5.5e' })).getByRole('group', { name: 'Core' })
        await user.click(within(modernCore).getByRole('button', { name: 'Core' }))
        const modernSource = within(modernCore).getByRole('checkbox', { name: getSourceName('XDMG') })
        const legacySource = within(legacyCore).getByRole('checkbox', { name: getSourceName('DMG') })
        const selectAll = within(sources).getByRole('button', { name: 'Select all' })
        const clearAll = within(sources).getByRole('button', { name: 'Clear all' })
        const search = screen.getByRole('textbox', { name: 'Search items' })
        expect(modernSource).toBeChecked()
        expect(legacySource).toBeChecked()
        expect(selectAll).toBeDisabled()
        await user.type(search, 'Relic')
        await user.selectOptions(screen.getByRole('combobox', { name: 'Items per page' }), '10')
        await user.click(screen.getByRole('button', { name: 'Next page' }))
        await user.click(modernSource)
        expect(screen.getByRole('button', { name: 'Page 1, current page' })).toBeInTheDocument()
        expect(screen.getByRole('combobox', { name: 'Items per page' })).toHaveValue('10')
        expect(legacySource).toBeChecked()
        expect(modernSource).not.toBeChecked()
        await user.selectOptions(screen.getByRole('combobox', { name: 'Items per page' }), '50')
        expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(22)
        await user.click(within(modernCore).getByRole('button', { name: 'Core' }))
        await user.click(clearAll)
        expect(screen.getByRole('heading', { name: 'No items found' })).toBeInTheDocument()
        expect(search).toHaveValue('Relic')
        expect(legacySource).not.toBeChecked()
        expect(clearAll).toBeDisabled()
        await user.click(selectAll)
        expect(search).toHaveValue('Relic')
        expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(23)
        expect(modernSource).toBeChecked()
        expect(legacySource).toBeChecked()
        await user.click(clearAll)
        await user.click(screen.getByRole('button', { name: 'Clear all filters' }))
        expect(selectAll).toBeDisabled()
        expect(search).toHaveValue('')
        expect(legacySource).toBeChecked()
        expect(screen.getByRole('row', { name: /DMG Gear/ })).toBeInTheDocument()
        expect(screen.getByRole('row', { name: /PHB Gear/ })).toBeInTheDocument()
    })

    it('toggles source editions without expanding subgroups and reflects partial selections', async () => {
        const user = userEvent.setup()
        render(<Catalog />)
        const sources = within(await openSources(user))
        const legacy = sources.getByRole('checkbox', { name: '5e' })
        const core = within(sources.getByRole('group', { name: '5e' })).getByRole('button', { name: 'Core' })
        expect(legacy).toBeChecked()
        await user.click(legacy)
        expect(core).toHaveAttribute('aria-expanded', 'false')
        expect(screen.getByRole('heading', { name: 'No items found' })).toBeInTheDocument()
        await user.click(legacy)
        await user.click(core)
        await user.click(sources.getByRole('checkbox', { name: getSourceName('PHB') }))
        expect(legacy).toBePartiallyChecked()
        await user.click(legacy)
        expect(legacy).toBeChecked()

        await user.click(screen.getByRole('radio', { name: 'Magic' }))
        const modern = sources.getByRole('checkbox', { name: '5.5e' })
        await user.click(modern)
        expect(legacy).toBeChecked()
        expect(screen.queryByRole('row', { name: /Modern Relic/ })).toBeNull()
        await user.click(legacy)
        expect(screen.getByRole('heading', { name: 'No items found' })).toBeInTheDocument()
        await user.click(modern)
        expect(legacy).not.toBeChecked()
        expect(screen.getByRole('row', { name: /Modern Relic/ })).toBeInTheDocument()
    })

    it('prunes unavailable selections on type and global configuration changes while preserving compatible sources', async () => {
        const user = userEvent.setup()
        const { rerender } = render(<Catalog />)
        const sources = await openSources(user)
        const openCore = async (edition: string) => {
            const group = within(sources).getByRole('group', { name: edition })
            await user.click(within(group).getByRole('button', { name: 'Core' }))
        }
        const legacySource = () => within(sources).getByRole('checkbox', { name: getSourceName('DMG') })
        const modernSource = () => within(sources).getByRole('checkbox', { name: getSourceName('XDMG') })
        await user.click(screen.getByRole('radio', { name: 'Magic' }))
        await openCore('5e')
        await openCore('5.5e')
        await user.click(modernSource())
        await user.click(screen.getByRole('radio', { name: 'Mundane' }))
        expect(legacySource()).toBeChecked()
        expect(within(sources).queryByRole('checkbox', { name: getSourceName('XDMG') })).not.toBeInTheDocument()
        expect(screen.queryByRole('row', { name: /PHB Gear/ })).not.toBeInTheDocument()
        await user.click(screen.getByRole('radio', { name: 'Magic' }))
        await openCore('5.5e')
        expect(modernSource()).not.toBeChecked()
        await user.click(legacySource())
        expect(screen.getByRole('heading', { name: 'No items found' })).toBeInTheDocument()
        await user.click(screen.getByRole('radio', { name: 'Mundane' }))
        expect(legacySource()).not.toBeChecked()
        expect(screen.getByRole('heading', { name: 'No items found' })).toBeInTheDocument()
        await user.click(screen.getByRole('radio', { name: 'Magic' }))
        await openCore('5.5e')
        await user.click(modernSource())
        rerender(<Catalog selectedSources={[ITEM_FIXTURES[0].source]} />)
        await waitFor(() => expect(legacySource()).toBeChecked())
        expect(within(sources).getByRole('button', { name: 'Select all' })).toBeDisabled()
        expect(within(sources).queryByRole('checkbox', { name: getSourceName('XDMG') })).not.toBeInTheDocument()
        expect(screen.queryByRole('row', { name: /Modern Relic/ })).not.toBeInTheDocument()
        expect(screen.getByRole('table')).toBeInTheDocument()
    })
})
