import type { Item } from '@/features/catalog/types'
import { presentItem } from '@/features/catalog/model/item-translations'
import type { MerchantInventoryEntry } from '../types'

export function findCatalogFamily(entry: MerchantInventoryEntry, items: Item[]): Item | undefined {
    return items.find((family) => family.id === entry.catalogSelection?.familyId || family.id === entry.item.id || family.variantOptions?.some((base) => base.resolvedItem.id === entry.item.id) || family.groupOptions?.some((group) => group.resolvedItem.id === entry.item.id || group.resolvedItem.variantOptions?.some((base) => base.resolvedItem.id === entry.item.id)))
}

export function findCatalogSelection(entry: MerchantInventoryEntry, family: Item) {
    const group = family.groupOptions?.find((option) => option.id === entry.catalogSelection?.groupId || option.resolvedItem.id === entry.item.id || option.resolvedItem.variantOptions?.some((base) => base.resolvedItem.id === entry.item.id))
    const base = (group?.resolvedItem ?? family).variantOptions?.find((option) => option.id === entry.catalogSelection?.baseId || option.resolvedItem.id === entry.item.id)
    return { familyId: family.id, groupId: group?.id, baseId: base?.id }
}

export function saveItemDraft(original: Item, draft: Item, language: string): Item {
    const baseline = presentItem(original, language)
    const result = structuredClone(original)
    const literals = new Set(original.textOverrides?.texts ?? [])
    const collect = (value: unknown) => {
        if (typeof value === 'string') literals.add(value)
        else if (Array.isArray(value)) value.forEach(collect)
        else if (value && typeof value === 'object') Object.values(value).forEach(collect)
    }
    for (const key of Object.keys(draft) as (keyof Item)[]) {
        if (JSON.stringify(draft[key]) !== JSON.stringify(baseline[key])) {
            Object.assign(result, { [key]: structuredClone(draft[key]) })
            collect(draft[key])
        }
    }
    result.textOverrides = { name: original.textOverrides?.name || draft.name !== baseline.name, texts: [...literals] }
    if (draft.description !== baseline.description && JSON.stringify(draft.descriptionBlocks) === JSON.stringify(baseline.descriptionBlocks)) {
        result.descriptionBlocks = [{ type: 'paragraph', text: draft.description }]
    }
    if (draft.basePriceGp !== baseline.basePriceGp) {
        result.hasExplicitPrice = draft.basePriceGp !== null
        result.basePriceOrigin = 'explicit'
        result.variantPriceGp = undefined
    }
    if (result.name !== original.name || result.source !== original.source) result.imageFallback = { name: original.name, source: original.source, fallback: original.imageFallback }
    return result
}
