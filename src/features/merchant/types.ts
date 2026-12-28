import type { CoinInventory } from '@/features/catalog/model/currency'
import type { Item, PricingModifiers, Rarity } from '@/features/catalog/types'

export interface MerchantGenerationSettings {
    shopType: string
    level: number
    players: number
    mundaneCount: number
    variance: number
    mundaneItemMax?: number
    magicItemMax?: number
}
export interface MerchantInventoryEntry {
    catalogSelection?: { familyId: string; groupId?: string; baseId?: string }
    id: string
    item: Item
    custom: boolean
    quantity: number
    manualPrice: number | null
}
export interface Merchant {
    id: string
    name: string
    alignment?: string
    species?: string
    race?: string
    location: string
    photo: string
    cash: number
    coins?: CoinInventory
    showCash: boolean
    showSellingPrices?: boolean
    inventory: MerchantInventoryEntry[]
    modifiers: PricingModifiers
    generation: MerchantGenerationSettings
    updatedAt: string
}
export interface MerchantPublicSnapshot {
    version: 1
    name: string
    alignment?: string
    species?: string
    race?: string
    location: string
    photo: string
    cash?: number
    showSellingPrices?: boolean
    inventory: { item?: Item; id: string; name: string; description: string; rarity: Rarity; type: string; quantity: number; price: number | null; sellPrice?: number | null }[]
}
