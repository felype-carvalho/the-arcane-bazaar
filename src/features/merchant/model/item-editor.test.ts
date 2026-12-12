import items from '@/features/catalog/data/items.json'
import base from '@/features/catalog/data/items-base.json'
import variants from '@/features/catalog/data/magicvariants.json'
import { buildCatalog } from '@/features/catalog/model/items/build-catalog'
import type { ItemJsonFiles } from '@/features/catalog/model/items/raw-types'
import { resolveFamilies } from './merchant'
import { parseSettingsBackup, serializeSettingsBackup } from '@/features/settings/model/settings-backup'
import { createDefaultProfileState } from '@/features/settings/model/defaults'
import { describe, expect, it } from 'vitest'
import { catalogTranslations, itemName, presentItem } from '@/features/catalog/model/item-translations'
import { resolveItemImages } from '@/features/catalog/model/items/item-images'
import { createEntry, createMerchant, customItem, isMerchantList, publicSnapshot, validItem } from './merchant'
import { findCatalogFamily, findCatalogSelection, saveItemDraft } from './item-editor'

describe('merchant item snapshots', () => {
    it('accepts existing resolved catalog snapshots with structured descriptions', () => {
        const catalog = buildCatalog({ items, base, variants } as unknown as ItemJsonFiles)
        const invalid = resolveFamilies(catalog).flat().filter((item) => !validItem(item)).map((item) => item.id)
        expect(invalid).toEqual([])
    })

    it('preserves untouched translations and literal edits through serialization and sharing', () => {
        const source = { ...customItem('Original'), id: 'editor-fixture', description: 'Original description', source: 'PHB', basePriceGp: 10 }
        catalogTranslations.items[source.id] = { name: 'Translated name', texts: { 'Original description': 'Translated description' } }
        const entry = createEntry(source)
        const draft = presentItem(entry.item, 'pt-BR')
        entry.item = saveItemDraft(entry.item, { ...draft, name: 'Personal name', basePriceGp: 20 }, 'pt-BR')
        expect(source.name).toBe('Original')
        expect(source.basePriceGp).toBe(10)
        expect(itemName(entry.item, 'pt-BR')).toBe('Personal name')
        expect(itemName(entry.item, 'en-US')).toBe('Personal name')
        expect(presentItem(entry.item, 'pt-BR').description).toBe('Translated description')
        const merchant = createMerchant()
        merchant.inventory = [entry]
        const restored = JSON.parse(JSON.stringify([merchant])) as unknown
        expect(isMerchantList(restored)).toBe(true)
        const snapshot = publicSnapshot(merchant, 'pt-BR')
        expect(snapshot.inventory[0].name).toBe('Personal name')
        expect(snapshot.inventory[0].description).toBe('Translated description')
        expect(snapshot.inventory[0].item?.textOverrides?.name).toBe(true)
        entry.catalogSelection = { familyId: source.id }
        const state = createDefaultProfileState()
        state.profiles[0].merchants = [merchant]
        expect(parseSettingsBackup(serializeSettingsBackup(state))).toEqual(state)
        delete catalogTranslations.items[source.id]
    })

    it('preserves artwork when renaming a clone and synchronizes description blocks', () => {
        const source = { ...customItem('Sword'), source: 'PHB', description: 'Old', descriptionBlocks: [{ type: 'paragraph' as const, text: 'Old' }] }
        const saved = saveItemDraft(source, { ...source, name: 'My sword', description: 'New' }, 'en-US')
        expect(saved.descriptionBlocks).toEqual([{ type: 'paragraph', text: 'New' }])
        expect(resolveItemImages([{ name: 'Sword', source: 'PHB', images: [{ type: 'image', href: { type: 'internal', path: 'sword.webp' } }] }], saved.name, saved.source, saved.imageFallback)).toHaveLength(1)
    })

    it('recovers a legacy resolved item and validates optional editor data', () => {
        const item = customItem('Base')
        const family = { ...customItem('Family'), variantOptions: [{ id: 'base', baseItemId: item.id, baseName: item.name, baseSource: '', basePriceGp: null, variantPriceGp: null, effectivePriceGp: null, resolvedItem: item }] }
        const entry = createEntry(item)
        expect(findCatalogFamily(entry, [family])).toBe(family)
        expect(findCatalogSelection(entry, family)).toEqual({ familyId: family.id, groupId: undefined, baseId: 'base' })
        expect(validItem({ ...item, descriptionBlocks: [{ type: 'table', columns: ['A'], rows: [['1', '2']] }] })).toBe(false)
        expect(validItem({ ...item, weaponInformation: [{ label: 'Damage', value: '1d6' }], textOverrides: { texts: ['1d6'] } })).toBe(true)
        expect(validItem({ ...item, sourcePage: -1 })).toBe(false)
    })
})
