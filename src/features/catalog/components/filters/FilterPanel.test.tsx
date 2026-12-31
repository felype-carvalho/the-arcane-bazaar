import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EMPTY_FILTERS } from '../../model/filtering'
import { getSourceName } from '../../model/sources'
import { FilterPanel } from './FilterPanel'
import i18n from '@/app/i18n'

describe('category filter visibility', () => {
    it('reorders categories by the selected language while preserving selections and internal values', async () => {
        const user = userEvent.setup()
        const onCategorySelect = vi.fn()
        const availableCategories = Object.freeze(['Amulet', 'Armor', 'Staff / Rod', 'Weapon'] as const)
        await i18n.changeLanguage('en-US')
        render(<FilterPanel
            filters={{ ...EMPTY_FILTERS, types: ['Magic'], categories: ['Armor'] }}
            availableRarities={[]}
            availableCategories={availableCategories}
            availableSources={[]}
            onSearch={vi.fn()}
            onTypeSelect={vi.fn()}
            onToggle={vi.fn()}
            onCategorySelect={onCategorySelect}
            onSourceSelect={vi.fn()}
            onSetAllSources={vi.fn()}
            onClear={vi.fn()}
        />)
        const categoryNames = (groupName: string) => within(screen.getByRole('group', { name: groupName }))
            .getAllByRole('button').slice(1).map((button) => button.lastElementChild?.textContent ?? button.textContent)

        try {
            expect(categoryNames('Category')).toEqual(['All', 'Amulet', 'Armor', 'Staff / Rod', 'Weapon'])
            await act(() => i18n.changeLanguage('pt-BR'))
            expect(categoryNames('Categoria')).toEqual(['Todos', 'Amuleto', 'Arma', 'Armadura', 'Cajado / Cetro'])
            expect(screen.getByRole('button', { name: 'Armadura' })).toHaveAttribute('aria-pressed', 'true')
            await user.click(screen.getByRole('button', { name: 'Arma' }))
            expect(onCategorySelect).toHaveBeenCalledWith('Weapon')
            await act(() => i18n.changeLanguage('en-US'))
            expect(categoryNames('Category')).toEqual(['All', 'Amulet', 'Armor', 'Staff / Rod', 'Weapon'])
            expect(screen.getByRole('button', { name: 'Armor' })).toHaveAttribute('aria-pressed', 'true')
        } finally {
            await act(() => i18n.changeLanguage('en-US'))
        }
    })

    it('reveals Cursed when magic categories become available', async () => {
        const user = userEvent.setup()
        const onCategorySelect = vi.fn()
        const commonProps = {
            availableRarities: [],
            availableSources: [],
            onSearch: vi.fn(),
            onTypeSelect: vi.fn(),
            onToggle: vi.fn(),
            onCategorySelect,
            onSourceSelect: vi.fn(),
            onSetAllSources: vi.fn(),
            onClear: vi.fn(),
        }
        const { rerender } = render(
            <FilterPanel {...commonProps} filters={{ ...EMPTY_FILTERS, types: ['Common'] }} availableCategories={['Armor']} />,
        )

        expect(screen.getByRole('button', { name: 'Category' })).toHaveAttribute('aria-expanded', 'true')

        rerender(
            <FilterPanel {...commonProps} filters={{ ...EMPTY_FILTERS, types: ['Magic'] }} availableCategories={['Armor', 'Cursed']} />,
        )

        const categoryFilter = screen.getByRole('group', { name: 'Category' })
        expect(screen.getByRole('button', { name: 'Category' })).toHaveAttribute('aria-expanded', 'true')
        await user.click(within(categoryFilter).getByRole('button', { name: 'Cursed' }))
        expect(onCategorySelect).toHaveBeenCalledWith('Cursed')

        await user.click(screen.getByRole('button', { name: 'Category' }))
        rerender(
            <FilterPanel {...commonProps} filters={{ ...EMPTY_FILTERS, types: ['Magic'] }} availableCategories={['Armor', 'Cursed', 'Weapon']} />,
        )
        expect(screen.getByRole('button', { name: 'Category' })).toHaveAttribute('aria-expanded', 'false')
    })
})

describe('catalog source filter layout', () => {
    it('opens editions, collapses subsections and supports keyboard controls beside the decorative chips', async () => {
        const user = userEvent.setup()
        const onSourceSelect = vi.fn()
        const sourceName = getSourceName('HAT-LMI')!
        render(<FilterPanel
            filters={{ ...EMPTY_FILTERS, sources: ['dmg'] }}
            availableRarities={[]}
            availableCategories={[]}
            availableSources={['OGA', 'SCAG', 'HAT-LMI', 'PSZ', 'DMG', 'XDMG', 'TEST']}
            onSearch={vi.fn()}
            onTypeSelect={vi.fn()}
            onToggle={vi.fn()}
            onCategorySelect={vi.fn()}
            onSourceSelect={onSourceSelect}
            onSetAllSources={vi.fn()}
            onClear={vi.fn()}
        />)

        await user.click(screen.getByRole('button', { name: 'Source' }))
        const sourceFilter = screen.getByRole('group', { name: 'Source' })
        const modern = within(sourceFilter).getByRole('group', { name: '5.5e' })
        const legacy = within(sourceFilter).getByRole('group', { name: '5e' })
        expect(modern).toAppearBefore(legacy)
        const modernToggle = within(modern).getByRole('button', { name: '5.5e' })
        const legacyToggle = within(legacy).getByRole('button', { name: '5e' })
        expect(modernToggle).toHaveAttribute('aria-expanded', 'true')
        expect(legacyToggle).toHaveAttribute('aria-expanded', 'true')
        expect(within(legacy).getAllByRole('button', { expanded: false }).map((button) => button.textContent))
            .toEqual(['Core', 'Setting', 'Setting Alt', 'Supplement', 'Supplement Alt'])
        expect(within(modern).getAllByRole('group')).toHaveLength(1)
        expect(within(legacy).queryByRole('checkbox')).not.toBeInTheDocument()
        expect(within(sourceFilter).getByRole('checkbox', { name: 'TEST' })).toAppearAfter(legacy)

        const supplement = within(legacy).getByRole('group', { name: 'Supplement' })
        const supplementToggle = within(supplement).getByRole('button', { name: 'Supplement' })
        supplementToggle.focus()
        await user.keyboard('{Enter}')
        expect(supplementToggle).toHaveAttribute('aria-expanded', 'true')
        await user.click(legacyToggle)
        expect(legacyToggle).toHaveAttribute('aria-expanded', 'false')
        expect(within(legacy).queryByRole('button', { name: 'Supplement' })).not.toBeInTheDocument()
        expect(modernToggle).toHaveAttribute('aria-expanded', 'true')
        await user.click(legacyToggle)
        expect(supplementToggle).toHaveAttribute('aria-expanded', 'true')
        await user.click(within(legacy).getByRole('button', { name: 'Core' }))
        expect(within(legacy).getByRole('checkbox', { name: getSourceName('DMG') })).toBeChecked()
        const checkbox = within(supplement).getByRole('checkbox', { name: sourceName })
        const name = within(supplement).getByText(sourceName)
        const chip = within(supplement).getByText('HAT-LMI')
        expect(checkbox).toAppearBefore(name)
        expect(name).toAppearBefore(chip)
        expect(name).not.toHaveAttribute('title')
        expect(chip).toHaveClass('source-chip')
        expect(chip).toHaveAttribute('aria-hidden', 'true')
        expect(chip).not.toHaveAttribute('tabindex')
        await user.hover(chip)
        expect(screen.getByRole('tooltip')).toHaveTextContent(`Source: 5e – ${sourceName}`)
        await user.click(name)
        expect(onSourceSelect).toHaveBeenCalledWith('HAT-LMI')
        onSourceSelect.mockClear()
        act(() => {
            supplementToggle.focus()
            checkbox.focus()
        })
        expect(screen.getByRole('tooltip')).toHaveTextContent(`Source: 5e – ${sourceName}`)
        await user.keyboard(' ')
        expect(onSourceSelect).toHaveBeenCalledWith('HAT-LMI')

        try {
            await act(() => i18n.changeLanguage('pt-BR'))
            expect(sourceFilter).toHaveAccessibleName('Fonte')
            expect(within(sourceFilter).getByRole('button', { name: 'Selecionar tudo' })).toBeInTheDocument()
            expect(within(sourceFilter).getByRole('button', { name: 'Limpar tudo' })).toBeInTheDocument()
            expect(within(legacy).getAllByRole('group').map((group) => group.querySelector('legend')?.textContent))
                .toEqual(['Básico', 'Cenário', 'Cenário Alternativo', 'Suplemento', 'Suplemento Alternativo'])
            expect(checkbox).toHaveAccessibleName(sourceName)
        } finally {
            await act(() => i18n.changeLanguage('en-US'))
        }
    })
})
