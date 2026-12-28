import { isPortrait } from './portrait'
import type { Category, Item, PricingModifiers } from '@/features/catalog/types'
import { calculatePricing, DEFAULT_MODIFIERS, ECONOMY_OPTIONS, MARKET_OPTIONS, REPUTATION_OPTIONS, NEGOTIATION_OPTIONS, MAGIC_FREQUENCY_OPTIONS } from '@/features/catalog/model/pricing'
import { COIN_UNITS, coinsToGp, CurrencyConverter } from '@/features/catalog/model/currency'
import { itemName, itemText } from '@/features/catalog/model/item-translations'
import type { Merchant, MerchantGenerationSettings, MerchantInventoryEntry, MerchantPublicSnapshot } from '../types'

export const MAGIC_RARITIES = ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary'] as const
export const MAGIC_STOCK = [[6, 4, 1, 0, 0], [10, 17, 6, 1, 0], [3, 7, 11, 7, 2], [0, 0, 5, 11, 9]] as const
export const DEFAULT_GENERATED_ITEM_MAX = 3
export const SHOP_CATEGORIES: Record<string, readonly Category[]> = {
    general: ['Adventuring Gear', 'Tool', 'Trade Good', 'Bag/Container', 'Food and Drink'],
    adventure: ['Adventuring Gear', 'Ammunition', 'Bag/Container', 'Weapon', 'Armor'],
    smith: ['Weapon', 'Armor', 'Ammunition', 'Tool'],
    temple: ['Amulet', 'Potion', 'Spellcasting Focus', 'Scroll'],
    alchemy: ['Potion', 'Poison', 'Explosive', 'Tool'],
    arcane: ['Spellcasting Focus', 'Scroll', 'Staff / Rod', 'Tome', 'Wondrous'],
    jewelry: ['Gem', 'Ring', 'Amulet'],
    tailor: ['Apparel', 'Bag/Container', 'Armor'],
    arts: ['Instrument', 'Tool'],
    shady: ['Poison', 'Tool', 'Explosive'],
    nautical: ['Vehicle', 'Adventuring Gear', 'Tool'],
    food: ['Food and Drink'],
    tattoo: ['Tattoo'],
}
export function createMerchant(): Merchant {
    return { id: crypto.randomUUID(), name: '', alignment: 'unaligned', species: '', location: '', photo: '', cash: 0, showCash: false, inventory: [], updatedAt: new Date().toISOString(), generation: { shopType: 'general', level: 1, players: 5, mundaneCount: 20, variance: 20, mundaneItemMax: DEFAULT_GENERATED_ITEM_MAX, magicItemMax: DEFAULT_GENERATED_ITEM_MAX }, modifiers: structuredClone(DEFAULT_MODIFIERS) }
}
export function entryPricing(entry: MerchantInventoryEntry, modifiers: PricingModifiers) {
    if (entry.manualPrice === 0) return { buyPrice: 0, sellPrice: 0 }
    return calculatePricing(entry.item, modifiers, entry.manualPrice)
}

export function entryPrice(entry: MerchantInventoryEntry, modifiers: PricingModifiers): number | null {
    return entryPricing(entry, modifiers)?.buyPrice ?? null
}
export function stockCash(entries: MerchantInventoryEntry[], modifiers: PricingModifiers): number {
    return Math.round(CurrencyConverter.normalizeGp(entries.reduce((total, entry) => total + entry.quantity * (entryPrice(entry, modifiers) ?? 0), 0) * 0.1) * 100) / 100
}
export function createEntry(item: Item, custom = false): MerchantInventoryEntry {
    return { id: crypto.randomUUID(), item: structuredClone(item), custom, quantity: 1, manualPrice: null }
}
export function customItem(name = ''): Item {
    return { id: crypto.randomUUID(), name, icon: '', type: 'Common', rarity: 'None', category: 'Other', categories: ['Other'], subtype: '', availability: 'Available', basePriceGp: null, weight: '', description: '', tags: [], properties: [], attunement: false, source: '', edition: 'unspecified', origin: 'item' }
}
export function resolveFamilies(items: Item[]): Item[][] {
    return items.map((item) => {
        const versions = item.groupOptions?.map((option) => option.resolvedItem) ?? [item]
        return versions.flatMap((version) => version.variantOptions?.map((option) => option.resolvedItem) ?? [version])
    })
}
// Specific tools and general gear use stable ID suffixes rather than translated labels.
const SHOP_ITEM_IDS: Record<string, readonly string[]> = {
    temple: ['holy-water', 'holy-water-flask', 'healer-s-kit', 'herbalism-kit', 'amulet', 'emblem', 'reliquary', 'prayer-book', 'candle', 'incense', 'potion-of-healing', 'potion-of-greater-healing', 'potion-of-superior-healing', 'potion-of-supreme-healing'],
    alchemy: ['alchemist-s-supplies', 'herbalism-kit', 'poisoner-s-kit', 'vial', 'acid-vial', 'acid', 'antitoxin', 'antitoxin-vial', 'flask', 'oil', 'oil-flask'],
    shady: ['thieves-tools', 'disguise-kit', 'forgery-kit', 'poisoner-s-kit', 'caltrops', 'ball-bearings', 'crowbar', 'manacles'],
    nautical: ['navigator-s-tools', 'fishing-tackle', 'rope', 'rope-hempen-50-feet', 'rope-silk-50-feet', 'grappling-hook', 'spyglass', 'net', 'block-and-tackle'],
    arts: ['calligrapher-s-supplies', 'painter-s-supplies', 'glassblower-s-tools', 'potter-s-tools', 'weaver-s-tools', 'woodcarver-s-tools', 'dice-set', 'playing-card-set', 'dragonchess-set', 'three-dragon-ante-set'],
    tailor: ['leather', 'studded-leather', 'hide', 'padded', 'weaver-s-tools', 'leatherworker-s-tools'],
    smith: ['smith-s-tools', 'mason-s-tools', 'tinker-s-tools', 'hammer', 'crowbar', 'chain-10-feet', 'whetstone'],
}
export function matchesShop(item: Item, shop: string): boolean {
    const explicit = SHOP_ITEM_IDS[shop]?.some((suffix) => item.id.endsWith('--' + suffix))
    if (explicit) return true
    if (!item.categories.some((category) => SHOP_CATEGORIES[shop]?.includes(category))) return false
    if (shop === 'temple') return item.categories.some((category) => category === 'Amulet') || /holy|divine|healing/.test(item.subtype.toLowerCase())
    if (['alchemy', 'shady', 'arts', 'smith'].includes(shop) && item.categories.includes('Tool')) return false
    if (shop === 'nautical') return item.categories.includes('Vehicle') && /water|ship|boat/.test(item.subtype.toLowerCase())
    if (shop === 'tailor' && item.categories.includes('Armor')) return /light|hide|leather/.test(item.subtype.toLowerCase())
    return true
}
export function generateInventory(items: Item[], settings: MerchantGenerationSettings, random: () => number = Math.random) {
    const families = resolveFamilies(items).map((family) => family.filter((item) => matchesShop(item, settings.shopType))).filter((family) => family.length)
    const entries: MerchantInventoryEntry[] = []
    const shortages: string[] = []
    const entriesByItem = new Map<string, MerchantInventoryEntry>()
    const pick = <T,>(values: T[]): T => values[Math.floor(random() * values.length)]
    const varying = (base: number) => Math.max(0, Math.round(base * (1 + (random() * 2 - 1) * settings.variance / 100)))
    const draw = (pool: Item[][], count: number, key: string, countUnits: boolean, itemMax: number) => {
        let remaining = count
        while (remaining > 0) {
            const fresh = pool.map((family) => family.filter((item) => !entriesByItem.has(item.id))).filter((family) => family.length)
            const eligible = !fresh.length && countUnits
                ? pool.map((family) => family.filter((item) => (entriesByItem.get(item.id)?.quantity ?? 0) < itemMax)).filter((family) => family.length)
                : fresh
            if (!eligible.length) { shortages.push(`${key}: ${remaining}`); break }
            const item = pick(pick(eligible))
            const existing = entriesByItem.get(item.id)
            const limit = countUnits ? Math.min(itemMax - (existing?.quantity ?? 0), remaining) : itemMax
            const quantity = 1 + Math.floor(random() * limit)
            if (existing) existing.quantity += quantity
            else {
                const entry = { ...createEntry(item), quantity }
                entriesByItem.set(item.id, entry)
                entries.push(entry)
            }
            remaining -= countUnits ? quantity : 1
        }
    }
    const mundaneTarget = varying(settings.mundaneCount)
    draw(families.map((family) => family.filter((item) => item.type === 'Common')).filter((family) => family.length), mundaneTarget, 'Common', false, settings.mundaneItemMax ?? DEFAULT_GENERATED_ITEM_MAX)
    const tier = settings.level <= 4 ? 0 : settings.level <= 10 ? 1 : settings.level <= 16 ? 2 : 3
    const playerScale = 1 + 0.1 * Math.max(0, settings.players - 5)
    let magicTarget = 0
    MAGIC_RARITIES.forEach((rarity, index) => {
        const target = varying(MAGIC_STOCK[tier][index] * playerScale)
        magicTarget += target
        draw(families.map((family) => family.filter((item) => item.type === 'Magic' && item.rarity === rarity)).filter((family) => family.length), target, rarity, true, settings.magicItemMax ?? DEFAULT_GENERATED_ITEM_MAX)
    })
    return { entries, shortages, targets: { mundane: mundaneTarget, magic: magicTarget } }
}
export function publicSnapshot(merchant: Merchant, language: string): MerchantPublicSnapshot {
    return {
        version: 1,
        name: merchant.name,
        alignment: merchant.alignment ?? '',
        species: merchant.species ?? merchant.race ?? '',
        location: merchant.location,
        photo: merchant.photo,
        ...(merchant.showCash ? { cash: merchant.cash } : {}),
        ...(merchant.showSellingPrices ? { showSellingPrices: true } : {}),
        inventory: merchant.inventory.map((entry) => {
            const pricing = entryPricing(entry, merchant.modifiers)
            return {
                item: { ...entry.item, groupOptions: undefined, variantOptions: undefined },
                id: entry.id,
                name: entry.custom ? entry.item.name : itemName(entry.item, language),
                description: entry.custom ? entry.item.description : itemText(entry.item, entry.item.description, language),
                type: entry.item.type,
                rarity: entry.item.rarity,
                quantity: entry.quantity,
                price: pricing?.buyPrice ?? null,
                ...(merchant.showSellingPrices ? { sellPrice: pricing?.sellPrice ?? null } : {}),
            }
        }),
    }
}
function validModifiers(modifiers: PricingModifiers): boolean {
    return ECONOMY_OPTIONS.some((option) => option.value === modifiers.economy)
        && MARKET_OPTIONS.some((option) => option.value === modifiers.market)
        && REPUTATION_OPTIONS.some((option) => option.value === modifiers.reputation)
        && NEGOTIATION_OPTIONS.some((option) => option.value === modifiers.negotiation)
        && MAGIC_FREQUENCY_OPTIONS.some((option) => option.value === modifiers.magicFrequency)
        && Array.isArray(modifiers.custom)
        && modifiers.custom.every((modifier) => typeof modifier.id === 'string' && typeof modifier.name === 'string' && Number.isFinite(modifier.percent))
}
export function validItem(item: Item): boolean {
    const informationKeys = ['weaponInformation', 'armorInformation', 'vehicleInformation', 'mountInformation', 'spellcastingFocusInformation'] as const
    const overrides = item.textOverrides
    return (overrides === undefined || (overrides !== null && typeof overrides === 'object' && (overrides.name === undefined || typeof overrides.name === 'boolean') && (overrides.texts === undefined || Array.isArray(overrides.texts) && overrides.texts.every((text) => typeof text === 'string'))))
        && informationKeys.every((key) => item[key] === undefined || Array.isArray(item[key]) && item[key].every((entry) => entry && typeof entry.label === 'string' && typeof entry.value === 'string'))
        && (item.characteristics === undefined || Array.isArray(item.characteristics) && item.characteristics.every((value) => typeof value === 'string'))
        && (item.sourcePage === undefined || Number.isSafeInteger(item.sourcePage) && item.sourcePage >= 0)
        && (item.attunementRequirement === undefined || typeof item.attunementRequirement === 'string')
        && (item.descriptionBlocks === undefined || Array.isArray(item.descriptionBlocks) && item.descriptionBlocks.every((block) => block && (block.type === 'paragraph' ? typeof block.text === 'string' : block.type === 'table' && (block.caption === undefined || typeof block.caption === 'string') && Array.isArray(block.columns) && block.columns.every((column) => typeof column === 'string') && Array.isArray(block.rows) && block.rows.every((row) => Array.isArray(row) && row.length === block.columns.length && row.every((cell) => typeof cell === 'string')))))
        && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.description === 'string'
        && (item.type === 'Common' || item.type === 'Magic')
        && ['None', ...MAGIC_RARITIES, 'Unknown', 'Varies', 'Artifact'].includes(item.rarity)
        && ['icon', 'category', 'subtype', 'availability', 'weight', 'source', 'edition', 'origin'].every((key) => typeof item[key as keyof Item] === 'string')
        && [item.categories, item.tags, item.properties].every((values) => Array.isArray(values) && values.every((value) => typeof value === 'string'))
        && typeof item.attunement === 'boolean' && (item.basePriceGp === null || Number.isFinite(item.basePriceGp) && item.basePriceGp >= 0)
}
export function migrateMerchantList(value: unknown): unknown {
    if (!Array.isArray(value)) return value
    return value.map((merchant) => {
        if (!merchant?.generation?.modifiers || Object.hasOwn(merchant, 'modifiers')) return merchant
        const { modifiers, ...generation } = merchant.generation
        return { ...merchant, modifiers, generation }
    })
}

function validGeneration(settings: MerchantGenerationSettings): boolean {
    const validMax = (value?: number) => value === undefined || (Number.isSafeInteger(value) && value >= 1)
    return Number.isInteger(settings.level) && settings.level >= 1 && settings.level <= 20
        && Number.isInteger(settings.players) && settings.players > 0
        && Number.isInteger(settings.mundaneCount) && settings.mundaneCount >= 0
        && Number.isFinite(settings.variance) && settings.variance >= 0 && settings.variance <= 100
        && Object.hasOwn(SHOP_CATEGORIES, settings.shopType)
        && validMax(settings.mundaneItemMax) && validMax(settings.magicItemMax)
}

export function isMerchantList(value: unknown): value is Merchant[] {
    if (!Array.isArray(value)) return false
    try {
        return value.every((merchant: Merchant) => typeof merchant.id === 'string' && validModifiers(merchant.modifiers) && typeof merchant.name === 'string' && typeof merchant.location === 'string' && (merchant.alignment === undefined || typeof merchant.alignment === 'string') && (merchant.species === undefined || typeof merchant.species === 'string') && (merchant.race === undefined || typeof merchant.race === 'string') && isPortrait(merchant.photo) && Number.isFinite(merchant.cash) && merchant.cash >= 0 && (merchant.coins === undefined || COIN_UNITS.every((unit) => Number.isSafeInteger(merchant.coins?.[unit]) && merchant.coins![unit] >= 0) && coinsToGp(merchant.coins) === merchant.cash) && typeof merchant.showCash === 'boolean' && (merchant.showSellingPrices === undefined || typeof merchant.showSellingPrices === 'boolean') && typeof merchant.updatedAt === 'string' && validGeneration(merchant.generation) && Array.isArray(merchant.inventory) && merchant.inventory.every((entry) => typeof entry.id === 'string' && (entry.catalogSelection === undefined || entry.catalogSelection !== null && typeof entry.catalogSelection.familyId === 'string' && (entry.catalogSelection.groupId === undefined || typeof entry.catalogSelection.groupId === 'string') && (entry.catalogSelection.baseId === undefined || typeof entry.catalogSelection.baseId === 'string')) && validItem(entry.item) && typeof entry.custom === 'boolean' && Number.isSafeInteger(entry.quantity) && entry.quantity >= 0 && (entry.manualPrice === null || Number.isFinite(entry.manualPrice) && entry.manualPrice >= 0) && typeof entry.item.name === 'string' && typeof entry.item.description === 'string' && typeof entry.item.id === 'string' && (entry.item.type === 'Magic' || entry.item.type === 'Common') && Array.isArray(entry.item.categories) && (entryPrice(entry, merchant.modifiers) === null || Number.isFinite(entryPrice(entry, merchant.modifiers)))))
    } catch { return false }
}
