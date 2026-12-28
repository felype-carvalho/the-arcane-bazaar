import { coinsFromGp, coinsToGp } from '@/features/catalog/model/currency'
import { describe, it, expect } from 'vitest'
import { createMerchant, createEntry, customItem, entryPrice, generateInventory, MAGIC_RARITIES, MAGIC_STOCK, publicSnapshot, stockCash, isMerchantList, migrateMerchantList } from './merchant'
import { validSnapshot } from '../api/session'
import { parseSettingsBackup, serializeSettingsBackup } from '@/features/settings/model/settings-backup'
import { createDefaultProfileState } from '@/features/settings/model/defaults'
import type { Item } from '@/features/catalog/types'

function candidates(): Item[] {
    return MAGIC_RARITIES.map((rarity) => ({ ...customItem(rarity), type: 'Magic', rarity, category: 'Instrument', categories: ['Instrument'], basePriceGp: 100 }))
}
describe('merchant generation', () => {
    it('preserves independent coin counts through backups and validates the gold total', () => {
        const state = createDefaultProfileState()
        const merchant = createMerchant()
        merchant.coins = { PP: 1, GP: 0, EP: 2, SP: 3, CP: 4 }
        merchant.cash = coinsToGp(merchant.coins)
        expect(merchant.cash).toBe(11.34)
        state.profiles[0].merchants = [merchant]
        expect(parseSettingsBackup(serializeSettingsBackup(state))).toEqual(state)
        expect(coinsFromGp(11.34)).toEqual({ PP: 0, GP: 11, EP: 0, SP: 3, CP: 4 })
        merchant.coins.EP = -1
        expect(isMerchantList([merchant])).toBe(false)
        merchant.coins.EP = 3
        expect(isMerchantList([merchant])).toBe(false)
    })

    it.each([1, 4, 5, 10, 11, 16, 17, 20])('uses the exact stock table at level %s without variance', (level) => {
        const settings = { ...createMerchant().generation, shopType: 'arts', level, variance: 0, mundaneCount: 0, magicItemMax: 30 }
        const input = candidates()
        const before = JSON.stringify(input)
        const result = generateInventory(input, settings, () => 0.5)
        const tier = level <= 4 ? 0 : level <= 10 ? 1 : level <= 16 ? 2 : 3
        expect(MAGIC_RARITIES.map((rarity) => result.entries.filter((entry) => entry.item.rarity === rarity).reduce((sum, entry) => sum + entry.quantity, 0))).toEqual(MAGIC_STOCK[tier])
        expect(result.shortages).toEqual([])
        expect(JSON.stringify(input)).toBe(before)
    })
    it('keeps four and five players equal and increases stock above five', () => {
        const settings = { ...createMerchant().generation, shopType: 'arts', variance: 0, mundaneCount: 0, magicItemMax: 30 }
        const count = (players: number) => generateInventory(candidates(), { ...settings, players }, () => 0.5).entries.reduce((sum, entry) => sum + entry.quantity, 0)
        expect(count(4)).toBe(count(5))
        expect(count(6)).toBeGreaterThan(count(5))
    })
    it('preserves zero rarities and applies both variance extremes', () => {
        const settings = { ...createMerchant().generation, shopType: 'arts', variance: 100, mundaneCount: 0, magicItemMax: 30 }
        expect(generateInventory(candidates(), settings, () => 0).entries).toEqual([])
        const result = generateInventory(candidates(), settings, () => 0.99999)
        expect(result.entries.map((entry) => entry.quantity)).toEqual([12, 8, 2])
        expect(result.entries.some((entry) => entry.item.rarity === 'Legendary')).toBe(false)
    })
    it('reports missing mundane types separately from the number of units drawn', () => {
        const mundane = { ...customItem('Hammer'), category: 'Instrument' as const, categories: ['Instrument' as const] }
        const result = generateInventory([mundane], { ...createMerchant().generation, shopType: 'arts', variance: 0 }, () => 0.5)
        expect(result.entries).toHaveLength(1)
        expect(result.entries[0].quantity).toBe(2)
        expect(result.shortages).toContain('Common: 19')
        expect(result.shortages).toContain('Rare: 1')
    })

    it('reports the drawn quantity targets even when a small item pool cannot fill them', () => {
        const mundane = { ...customItem('Hammer'), category: 'Instrument' as const, categories: ['Instrument' as const] }
        const settings = { ...createMerchant().generation, shopType: 'arts' }
        const fixed = generateInventory([mundane], { ...settings, variance: 0 }, () => 0.99)
        const varied = generateInventory([mundane], { ...settings, variance: 100 }, () => 0.99)
        expect(fixed.targets).toEqual({ mundane: 20, magic: 11 })
        expect(varied.targets).toEqual({ mundane: 40, magic: 22 })
        expect(fixed.entries.map((entry) => entry.quantity)).toEqual([3])
        expect(varied.entries.map((entry) => entry.quantity)).toEqual([3])
    })

    it('draws multiple units per item even when enough distinct items are available', () => {
        const mundane = Array.from({ length: 3 }, (_, index) => ({ ...customItem(`Instrument ${index}`), category: 'Instrument' as const, categories: ['Instrument' as const] }))
        const magic = Array.from({ length: 12 }, (_, index) => ({ ...customItem(`Magic instrument ${index}`), type: 'Magic' as const, rarity: 'Common' as const, category: 'Instrument' as const, categories: ['Instrument' as const] }))
        const settings = { ...createMerchant().generation, shopType: 'arts', variance: 0, mundaneCount: 3 }
        const result = generateInventory([...mundane, ...magic], settings, () => 0.8)
        const mundaneEntries = result.entries.filter(({ item }) => item.type === 'Common')
        const magicEntries = result.entries.filter(({ item }) => item.type === 'Magic')
        expect(mundaneEntries.map(({ quantity }) => quantity)).toEqual([3, 3, 3])
        expect(magicEntries.map(({ quantity }) => quantity)).toEqual([3, 3])
        expect(new Set(result.entries.map(({ item }) => item.id)).size).toBe(result.entries.length)
    })

    it('applies independent item limits and reports magic units that exceed available capacity', () => {
        const mundane = { ...customItem('Lute'), category: 'Instrument' as const, categories: ['Instrument' as const] }
        const [magic] = candidates()
        const settings = { ...createMerchant().generation, shopType: 'arts', variance: 0, mundaneCount: 1, mundaneItemMax: 5, magicItemMax: 2 }
        const result = generateInventory([mundane, magic], settings, () => 0.8)
        expect(result.entries.map(({ quantity }) => quantity)).toEqual([5, 2])
        expect(result.shortages).toContain('Common: 4')
        expect(result.targets).toEqual({ mundane: 1, magic: 11 })
    })

    it('keeps legacy generation settings valid and round-trips configured limits', () => {
        const merchant = createMerchant()
        merchant.generation = { shopType: 'arts', level: 1, players: 5, mundaneCount: 0, variance: 0 }
        expect(isMerchantList([merchant])).toBe(true)
        expect(generateInventory(candidates(), merchant.generation, () => 0.99).entries.map(({ quantity }) => quantity)).toEqual([3, 3, 1])

        merchant.generation = { ...merchant.generation, magicItemMax: 5, mundaneItemMax: 2 }
        const state = createDefaultProfileState()
        state.profiles[0].merchants = [merchant]
        expect(parseSettingsBackup(serializeSettingsBackup(state))).toEqual(state)
        merchant.generation.magicItemMax = 0
        expect(isMerchantList([merchant])).toBe(false)
    })
    it('resolves family versions before classifying rarity and price', () => {
        const resolved = candidates()[2]
        const parent = { ...customItem('Family'), groupOptions: [{ id: 'rare', label: 'Rare', source: '', kind: 'member' as const, rarityOrigin: 'explicit' as const, resolvedItem: resolved }] }
        const result = generateInventory([parent], { ...createMerchant().generation, shopType: 'arts', variance: 0, mundaneCount: 0 }, () => 0.5)
        expect(result.entries).toHaveLength(1)
        expect(result.entries[0].item.id).toBe(resolved.id)
    })
})
describe('merchant prices, backups and public data', () => {
    it.each(['https://example.com/portrait.webp', 'http://example.com/portrait.png', 'data:image/webp;base64,AAA', ''])('round-trips portrait %s through backups and public snapshots', (photo) => {
        const state = createDefaultProfileState()
        const merchant = { ...createMerchant(), photo }
        state.profiles[0].merchants = [merchant]
        expect(parseSettingsBackup(serializeSettingsBackup(state))).toEqual(state)
        expect(validSnapshot(publicSnapshot(merchant, 'en-US'))).toBe(true)
    })

    it.each(['javascript:alert(1)', 'file:///image.png', '//example.com/image.png', 'data:text/html,bad', 'https://user:password@example.com/image.png'])('rejects portrait %s locally and in shared data', (photo) => {
        const merchant = { ...createMerchant(), photo }
        expect(isMerchantList([merchant])).toBe(false)
        expect(validSnapshot(publicSnapshot(merchant, 'en-US'))).toBe(false)
    })
    it('uses the player purchase price and preserves a zero manual price', () => {
        const merchant = createMerchant()
        const entry = createEntry(candidates()[0])
        expect(entryPrice(entry, merchant.modifiers)).toBe(100)
        merchant.modifiers.market = 'competitive'
        expect(entryPrice(entry, merchant.modifiers)).toBe(80)
        entry.manualPrice = 50
        expect(entryPrice(entry, merchant.modifiers)).toBe(40)
        entry.manualPrice = 0
        expect(entryPrice(entry, merchant.modifiers)).toBe(0)
        entry.manualPrice = null; entry.quantity = 5
        expect(stockCash([entry], merchant.modifiers)).toBe(40)
    })
    it('migrates each merchant’s saved generator modifiers', () => {
        const { modifiers, generation, ...merchant } = createMerchant()
        modifiers.market = 'competitive'
        const migrated = migrateMerchantList([{ ...merchant, generation: { ...generation, modifiers } }])
        expect(isMerchantList(migrated)).toBe(true)
        expect(migrated).toEqual([{ ...merchant, generation, modifiers }])
    })

    it('includes the price paid by the merchant only when enabled', () => {
        const merchant = createMerchant()
        merchant.inventory = [createEntry(candidates()[0])]
        expect(publicSnapshot(merchant, 'en-US').inventory[0]).not.toHaveProperty('sellPrice')
        merchant.showSellingPrices = true
        const snapshot = publicSnapshot(merchant, 'en-US')
        expect(snapshot.showSellingPrices).toBe(true)
        expect(snapshot.inventory[0]).toMatchObject({ price: 100, sellPrice: 50 })
        expect(validSnapshot(snapshot)).toBe(true)
        expect(validSnapshot({ ...snapshot, inventory: [{ ...snapshot.inventory[0], sellPrice: -1 }] })).toBe(false)
    })

    it('omits private settings and cash unless explicitly enabled', () => {
        const merchant = createMerchant()
        merchant.cash = 123
        expect(publicSnapshot(merchant, 'en-US')).not.toHaveProperty('cash')
        expect(publicSnapshot(merchant, 'en-US')).not.toHaveProperty('generation')
        merchant.showCash = true
        expect(publicSnapshot(merchant, 'en-US').cash).toBe(123)
        expect(validSnapshot(publicSnapshot(merchant, 'en-US'))).toBe(true)
        expect(validSnapshot({ ...publicSnapshot(merchant, 'en-US'), photo: 'javascript:bad' })).toBe(false)
    })
    it('round-trips merchants through a versioned profile backup and rejects invalid quantities', () => {
        const state = createDefaultProfileState()
        const merchant = createMerchant()
        merchant.inventory.push(createEntry(candidates()[0]))
        state.profiles[0].merchants = [merchant]
        expect(parseSettingsBackup(serializeSettingsBackup(state))).toEqual(state)
        merchant.inventory[0].quantity = -1
        expect(isMerchantList([merchant])).toBe(false)
        expect(() => parseSettingsBackup(serializeSettingsBackup(state))).toThrow('Invalid merchant data')
    })
})
