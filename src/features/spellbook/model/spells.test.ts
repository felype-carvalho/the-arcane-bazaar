import { describe, expect, it } from 'vitest'
import { createDefaultProfileState } from '@/features/settings/model/defaults'
import { parseSettingsBackup, serializeSettingsBackup } from '@/features/settings/model/settings-backup'
import { byId, spells, searchSpells, selectedSpells } from './spells'
import { initialBook } from './state'
import { paginate } from './print-layout'

describe('spellbook', () => {
    it('loads all indexed publications with independent editions and readable text', () => {
        expect(spells).toHaveLength(1038)
        expect(byId.size).toBe(spells.length)
        expect(new Set(spells.map(spell => spell.source)).size).toBe(19)
        expect(spells.every(spell => spell.blocks.length && Number.isFinite(spell.casting))).toBe(true)
        expect(spells.filter(spell => /\{@|\[cell\]/.test(JSON.stringify([spell.blocks, spell.upgrades]))).map(spell => spell.id)).toEqual([])
        const results = searchSpells(spells, { ...initialBook, search: ' FireBall ', filters: { class: ['Wizard'], level: ['3'] } }, String)
        expect(JSON.stringify(results[0].upgrades)).toContain('1d6')
        expect(JSON.stringify(results[0].upgrades)).not.toContain('8d6')
        expect(results.map(spell => spell.id)).toEqual(['fireball|phb', 'fireball|xphb'])
        expect(results.map(spell => spell.facets.edition[0])).toEqual(['5e', '5.5e'])
    })

    it('matches any school but requires all chosen components and respects source restrictions', () => {
        const results = searchSpells(spells, { ...initialBook, filters: {
            school: ['V', 'C'], source: ['PHB'], components: ['V', 'M'],
        } }, String)
        expect(results.map(spell => spell.id)).toContain('fireball|phb')
        expect(results.every(spell => spell.source === 'PHB' && spell.components.v && spell.components.m)).toBe(true)
        expect(selectedSpells(['fireball|phb', 'shield|phb']).map(spell => spell.level)).toEqual([1, 3])
    })

    it('applies affirmative spell flags and treats legacy No and mixed selections as unrestricted', () => {
        const available = selectedSpells(['detect magic|phb', 'alarm|phb', 'hold person|phb', 'fireball|phb'])
        const filtered = searchSpells(available, { ...initialBook, filters: { concentration: ['yes'], ritual: ['yes'] } }, String)
        expect(filtered.map(spell => spell.id)).toEqual(['detect magic|phb'])
        const legacy = searchSpells(available, { ...initialBook, filters: { concentration: ['no'], ritual: ['yes', 'no'] } }, String)
        expect(legacy).toEqual(searchSpells(available, initialBook, String))
    })

    it('round trips profile data without allowing duplicate spells', () => {
        const state = createDefaultProfileState()
        expect(parseSettingsBackup(serializeSettingsBackup(state))).toEqual(state)
        state.profiles[0].spellbook = { ...initialBook, selectedSpellIds: ['shield|phb'] }
        expect(parseSettingsBackup(serializeSettingsBackup(state))).toEqual(state)
        state.profiles[0].spellbook.noSourcesSelected = true
        const restored = parseSettingsBackup(serializeSettingsBackup(state)).profiles[0].spellbook!
        expect(restored.noSourcesSelected).toBe(true)
        expect(searchSpells(spells, restored, String)).toEqual([])
        expect(searchSpells(spells, { ...initialBook, filters: { source: [] } }, String)).toHaveLength(spells.length)
        state.profiles[0].spellbook.selectedSpellIds.push('shield|phb')
        expect(() => parseSettingsBackup(serializeSettingsBackup(state))).toThrow('Invalid spellbook')
    })

    it.each([1, 9, 10, 30])('prints %i standard cards', count => {
        const pages = paginate(spells.slice(0, count).map(spell => ({ spell, size: 0 })))
        expect(pages).toHaveLength(Math.ceil(count / 9))
    })

    it('keeps mixed sizes within their sheets without overlap or omitted cards', () => {
        const pages = paginate(spells.map((spell, i) => ({ spell, size: i % 4 })))
        expect(pages.flat().map(item => item.spell.id)).toEqual(spells.map(spell => spell.id))
        for (const page of pages) {
            const cells = new Set<number>()
            for (const { row, column, width, height } of page) {
                expect(row + height).toBeLessThanOrEqual(3)
                expect(column + width).toBeLessThanOrEqual(3)
                for (let y = row; y < row + height; y++) {
                    for (let x = column; x < column + width; x++) {
                        expect(cells.has(y * 3 + x)).toBe(false)
                        cells.add(y * 3 + x)
                    }
                }
            }
        }
    })
})
