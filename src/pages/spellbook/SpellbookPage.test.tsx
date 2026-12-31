import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import i18n from '@/app/i18n'
import { SettingsProvider, type SettingsStorage } from '@/features/settings'
import { createDefaultProfileState, createDefaultSettings } from '@/features/settings/model/defaults'
import { initialBook } from '@/features/spellbook/model/state'
import { SpellbookPage } from './SpellbookPage'

describe('Spellbook page', () => {
    it('persists page selection across searches and keeps disabled sources in the book', async () => {
        let state = createDefaultProfileState()
        const storage: SettingsStorage = {
            load: async () => createDefaultSettings(), save: async () => {}, reset: async () => createDefaultSettings(),
            loadProfiles: async () => state, saveProfiles: async next => { state = next },
        }
        function mount() {
            return render(<SettingsProvider storage={storage}><SpellbookPage /></SettingsProvider>)
        }
        const view = mount()
        const search = await screen.findByRole('searchbox')
        fireEvent.change(search, { target: { value: 'fireball' } })
        const table = within(screen.getByRole('table'))
        const selectPage = table.getByLabelText('Select page')
        expect(table.queryByText(/^5(?:\.5)?e$/)).toBeNull()
        const modernFireball = within(table.getByLabelText('Fireball XPHB').closest('tr')!)
        fireEvent.mouseEnter(modernFireball.getByText("PHB'24"))
        expect(screen.getByRole('tooltip')).toHaveTextContent("Source: 5.5e – Player's Handbook (2024)")
        fireEvent.click(table.getByLabelText('Fireball PHB'))
        expect(selectPage).toBePartiallyChecked()
        fireEvent.click(selectPage)
        expect(selectPage).toBeChecked()
        fireEvent.change(search, { target: { value: 'shield' } })
        expect(screen.getByLabelText('Remove Fireball PHB')).toBeInTheDocument()
        fireEvent.click(screen.getByLabelText('Remove Fireball XPHB'))
        await waitFor(() => expect(state.profiles[0].spellbook?.selectedSpellIds).toHaveLength(3))
        view.unmount()
        state.profiles[0].settings.selectedSources = ['XPHB']
        mount()
        expect(await screen.findByRole('searchbox')).toHaveValue('shield')
        expect(screen.getAllByText('Source disabled')).toHaveLength(2)
        expect(screen.queryByLabelText('Shield PHB')).toBeNull()
        expect(screen.getByLabelText('Shield XPHB')).toBeInTheDocument()
    })

    it('uses grouped source checkboxes and restores all available sources when filters are cleared', async () => {
        const user = userEvent.setup()
        const state = createDefaultProfileState()
        state.profiles[0].settings.selectedSources = ['PHB']
        const saveProfiles = vi.fn(async () => {})
        render(<SettingsProvider storage={{
            load: async () => createDefaultSettings(), save: async () => {}, reset: async () => createDefaultSettings(),
            loadProfiles: async () => state, saveProfiles,
        }}><SpellbookPage /></SettingsProvider>)

        const filters = within(await screen.findByRole('complementary', { name: 'Spell filters' }))
        const source = filters.getByRole('button', { name: 'Source' })
        expect(source).toHaveAttribute('aria-expanded', 'false')
        source.focus()
        await user.keyboard('{Enter}')
        expect(source).toHaveAttribute('aria-expanded', 'true')
        await user.click(filters.getByRole('button', { name: 'Core' }))
        const sourceCheckbox = filters.getByRole('checkbox', { name: /Player.s Handbook/i })
        expect(sourceCheckbox).toBeChecked()
        await user.click(sourceCheckbox)
        expect(await screen.findByRole('heading', { name: 'No spells found' })).toBeInTheDocument()
        await waitFor(() => expect(saveProfiles).toHaveBeenLastCalledWith(expect.objectContaining({
            profiles: [expect.objectContaining({ spellbook: expect.objectContaining({ noSourcesSelected: true }) })],
        })))
        await user.click(filters.getByRole('button', { name: 'Select all' }))
        expect(sourceCheckbox).toBeChecked()
        await user.click(filters.getByRole('button', { name: 'Clear all' }))
        expect(sourceCheckbox).not.toBeChecked()
        await user.click(filters.getByRole('button', { name: 'Clear all filters' }))
        expect(sourceCheckbox).toBeChecked()
        expect(screen.queryByRole('heading', { name: 'No spells found' })).toBeNull()
    })

    it('lists each spell’s components after School, including concentration, ritual and royalty', async () => {
        render(<SettingsProvider><SpellbookPage /></SettingsProvider>)
        const search = await screen.findByRole('searchbox')
        const table = within(screen.getByRole('table'))
        const school = table.getByRole('columnheader', { name: /School/ })
        const components = table.getByRole('columnheader', { name: 'Components' })
        expect(school.nextElementSibling).toBe(components)

        fireEvent.change(search, { target: { value: 'detect magic' } })
        const detectMagic = within(table.getByRole('checkbox', { name: 'Detect Magic PHB' }).closest('tr')!)
        expect(detectMagic.getByRole('cell', { name: 'V, S, Concentration, Ritual' })).toBeInTheDocument()

        fireEvent.change(search, { target: { value: 'glowing coin' } })
        const glowingCoin = within(table.getByRole('checkbox', { name: "Jim's Glowing Coin AI" }).closest('tr')!)
        expect(glowingCoin.getByRole('cell', { name: 'S, M, R' })).toBeInTheDocument()
    })

    it('selects multiple spell levels, localizes their display, and clears the filter', async () => {
        const user = userEvent.setup()
        render(<SettingsProvider><SpellbookPage /></SettingsProvider>)
        const filters = within(await screen.findByRole('complementary', { name: 'Spell filters' }))
        const level = within(filters.getByRole('group', { name: 'Level' }))
        await user.type(filters.getByRole('searchbox'), 'fireball')
        await user.click(level.getByText('All'))
        expect(level.getAllByRole('checkbox').map(option => option.closest('label')?.textContent))
            .toEqual(['Cantrip', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'])

        await user.click(level.getByRole('checkbox', { name: '3rd' }))
        expect(screen.getByLabelText('Fireball PHB')).toBeInTheDocument()
        expect(screen.queryByLabelText('Delayed Blast Fireball PHB')).toBeNull()
        await user.click(level.getByRole('checkbox', { name: '7th' }))
        expect(level.getByText('3rd, 7th')).toBeVisible()
        expect(screen.getByLabelText('Fireball PHB')).toBeInTheDocument()
        expect(screen.getByLabelText('Delayed Blast Fireball PHB')).toBeInTheDocument()

        try {
            await act(() => i18n.changeLanguage('pt-BR'))
            expect(level.getAllByRole('checkbox').map(option => option.closest('label')?.textContent))
                .toEqual(['Truque', '1º', '2º', '3º', '4º', '5º', '6º', '7º', '8º', '9º'])
            expect(level.getByText('3º, 7º')).toBeVisible()
            const fireball = within(screen.getByLabelText('Fireball PHB').closest('tr')!)
            expect(fireball.getByRole('cell', { name: '3º' })).toBeInTheDocument()
        } finally {
            await act(() => i18n.changeLanguage('en-US'))
        }

        await user.click(level.getByRole('button', { name: 'Clear' }))
        expect(level.getByText('All')).toBeVisible()
        expect(level.getByRole('checkbox', { name: '3rd' })).not.toBeChecked()
        expect(level.getByRole('checkbox', { name: '7th' })).not.toBeChecked()
    })

    it('places Spell Description between School and Class and applies grouped description filters', async () => {
        const user = userEvent.setup()
        render(<SettingsProvider><SpellbookPage /></SettingsProvider>)
        const filters = within(await screen.findByRole('complementary', { name: 'Spell filters' }))
        const description = filters.getByRole('button', { name: 'Spell Description' })
        const spellClass = filters.getByRole('button', { name: 'Class' })
        expect(filters.getByRole('button', { name: 'School' })).toAppearBefore(description)
        expect(description).toAppearBefore(spellClass)
        expect(description).toHaveAttribute('aria-expanded', 'false')
        expect(filters.queryByRole('button', { name: 'Casting time' })).toBeNull()
        await user.click(description)
        const section = within(filters.getByRole('group', { name: 'Spell Description' }))
        for (const group of ['Casting time', 'Range', 'Duration', 'Components']) {
            expect(section.getByRole('group', { name: group })).toBeVisible()
        }
        const components = within(section.getByRole('group', { name: 'Components' }))
        expect(components.getAllByRole('checkbox').map(option => option.closest('label')?.textContent))
            .toEqual(['V', 'S', 'M', 'R'])
        const range = within(section.getByRole('group', { name: 'Range' }))
        await user.click(range.getByText('All'))
        const rangeOptions = range.getAllByRole('checkbox')
        expect(rangeOptions.slice(0, 5).map(option => option.closest('label')?.textContent))
            .toEqual(['Self', 'Sight', 'Special', 'Touch', 'Unlimited'])
        expect(range.getByRole('checkbox', { name: /^5 ft/ })).toAppearBefore(range.getByRole('checkbox', { name: /^1,000 ft/ }))
        expect(range.getByRole('checkbox', { name: /^1,000 ft/ })).toAppearBefore(range.getByRole('checkbox', { name: /^1 mi/ }))
        const duration = within(section.getByRole('group', { name: 'Duration' }))
        await user.click(duration.getByText('All'))
        expect(duration.getAllByRole('checkbox').map(option => option.closest('label')?.textContent))
            .toEqual(['Instantaneous', 'Round', 'Minute', 'Hour', 'Day', 'Permanent', 'Special'])
        const castingTime = within(section.getByRole('group', { name: 'Casting time' }))
        await user.click(castingTime.getByText('All'))
        await user.click(castingTime.getByRole('checkbox', { name: 'Action' }))
        await user.click(castingTime.getByRole('checkbox', { name: 'Reaction' }))
        expect(castingTime.getByRole('checkbox', { name: 'Action' })).toBeChecked()
        expect(castingTime.getByRole('checkbox', { name: 'Reaction' })).toBeChecked()
        await user.click(castingTime.getByRole('button', { name: 'Clear' }))
        expect(castingTime.getByRole('checkbox', { name: 'Action' })).not.toBeChecked()
        await user.type(filters.getByRole('searchbox'), 'fireball')
        expect(screen.getByLabelText('Delayed Blast Fireball PHB')).toBeInTheDocument()
        const concentration = section.getByRole('checkbox', { name: 'Concentration' })
        const ritual = section.getByRole('checkbox', { name: 'Ritual' })
        expect(concentration).not.toBeChecked()
        expect(ritual).not.toBeChecked()
        await user.click(concentration)
        expect(concentration).toBeChecked()
        expect(screen.queryByLabelText('Fireball PHB')).toBeNull()
        expect(screen.getByLabelText('Delayed Blast Fireball PHB')).toBeInTheDocument()
        await user.click(concentration)
        expect(screen.getByLabelText('Fireball PHB')).toBeInTheDocument()
        await user.click(ritual)
        expect(ritual).toBeChecked()
        expect(screen.queryByLabelText('Fireball PHB')).toBeNull()
        await user.click(ritual)
        expect(screen.getByLabelText('Fireball PHB')).toBeInTheDocument()
    })

    it('toggles editions from Sources and reflects an older saved edition filter', async () => {
        const user = userEvent.setup()
        const state = createDefaultProfileState()
        state.profiles[0].spellbook = { ...initialBook, search: 'fireball', filters: { edition: ['5e'] } }
        const saveProfiles = vi.fn(async () => {})
        render(<SettingsProvider storage={{
            load: async () => createDefaultSettings(), save: async () => {}, reset: async () => createDefaultSettings(),
            loadProfiles: async () => state, saveProfiles,
        }}><SpellbookPage /></SettingsProvider>)

        const filters = within(await screen.findByRole('complementary', { name: 'Spell filters' }))
        expect(filters.queryByRole('button', { name: 'Edition' })).toBeNull()
        await user.click(filters.getByRole('button', { name: 'Source' }))
        const legacy = filters.getByRole('checkbox', { name: '5e' })
        const modern = filters.getByRole('checkbox', { name: '5.5e' })
        expect(legacy).toBeChecked()
        expect(modern).not.toBeChecked()
        expect(screen.queryByLabelText('Fireball XPHB')).toBeNull()
        await user.click(modern)
        expect(legacy).toBeChecked()
        expect(screen.getByLabelText('Fireball XPHB')).toBeInTheDocument()
        await user.click(legacy)
        expect(modern).toBeChecked()
        expect(screen.queryByLabelText('Fireball PHB')).toBeNull()

        const modernGroup = within(filters.getByRole('group', { name: '5.5e' }))
        await user.click(modernGroup.getByRole('button', { name: 'Core' }))
        await user.click(modernGroup.getByRole('checkbox', { name: /Player.s Handbook/i }))
        expect(modern).toBePartiallyChecked()
        await user.click(modern)
        expect(modern).toBeChecked()
        expect(legacy).not.toBeChecked()
    })

    it('shows a card on hover and opens spell details without changing the selection', async () => {
        const show = vi.fn()
        const close = vi.fn()
        const prototype = HTMLDialogElement.prototype
        const previous = { showModal: prototype.showModal, close: prototype.close }
        Object.assign(prototype, {
            showModal(this: HTMLDialogElement) { show(); this.setAttribute('open', '') },
            close(this: HTMLDialogElement) { close(); this.removeAttribute('open') },
        })
        try {
            render(<SettingsProvider><SpellbookPage /></SettingsProvider>)
            fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'fireball' } })
            const checkbox = screen.getByLabelText('Fireball PHB')
            const row = within(checkbox.closest('tr')!)
            fireEvent.mouseEnter(row.getByText('Fireball'))
            expect(await screen.findByRole('article')).toHaveTextContent('8d6')
            fireEvent.keyDown(document, { key: 'Escape' })
            expect(screen.queryByRole('article')).toBeNull()
            fireEvent.click(row.getByLabelText('View spell Fireball PHB'))
            expect(show).toHaveBeenCalled()
            const dialog = within(screen.getByRole('dialog', { name: 'Fireball' }))
            expect(dialog.getByRole('heading', { name: 'Spell Description' })).toBeInTheDocument()
            expect(dialog.getByText(/8d6/)).toBeInTheDocument()
            expect(dialog.getByText(/bat guano/)).toBeInTheDocument()
            expect(dialog.getByRole('heading', { name: 'At higher levels' })).toBeInTheDocument()
            expect(dialog.getByText('Casting time')).toBeInTheDocument()
            expect(dialog.getByText('Class')).toBeInTheDocument()
            expect(dialog.queryByRole('article')).toBeNull()
            expect(checkbox).not.toBeChecked()
        } finally {
            cleanup()
            Object.assign(prototype, previous)
        }
    })

    it('shows description tables and concentration in spell details', async () => {
        const prototype = HTMLDialogElement.prototype
        const previous = { showModal: prototype.showModal, close: prototype.close }
        Object.assign(prototype, {
            showModal(this: HTMLDialogElement) { this.setAttribute('open', '') },
            close(this: HTMLDialogElement) { this.removeAttribute('open') },
        })
        try {
            render(<SettingsProvider><SpellbookPage /></SettingsProvider>)
            fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'animate objects' } })
            fireEvent.click(screen.getByLabelText('View spell Animate Objects PHB'))
            const dialog = within(screen.getByRole('dialog', { name: 'Animate Objects' }))
            expect(dialog.getAllByText('Concentration').length).toBeGreaterThan(0)
            expect(dialog.getByRole('table', { name: 'Animated Object Statistics' })).toBeInTheDocument()
            expect(dialog.getByRole('columnheader', { name: 'Attack' })).toBeInTheDocument()
        } finally {
            cleanup()
            Object.assign(prototype, previous)
        }
    })
})
