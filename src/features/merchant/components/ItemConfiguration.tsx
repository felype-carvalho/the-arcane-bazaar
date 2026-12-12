import { GroupOptionSelector } from '@/features/catalog/components/item/GroupOptionSelector'
import { BaseItemSelector } from '@/features/catalog/components/item/BaseItemSelector'
import { resolveItemSelection } from '@/features/catalog/model/items/resolve-item-selection'
import type { Item } from '@/features/catalog/types'

export function ItemConfiguration({ family, groupId, baseId, onChange }: { family: Item; groupId?: string; baseId?: string; onChange: (groupId: string, baseId: string) => void }) {
    const selection = resolveItemSelection(family, groupId, baseId)
    return <div className="space-y-4">
        {family.groupOptions && <GroupOptionSelector item={family} selectedOption={selection.selectedGroupOption} onSelect={(id) => onChange(id, '')} />}
        {selection.pendingSelection !== 'groupOption' && selection.groupResolvedItem.variantOptions && <BaseItemSelector item={selection.groupResolvedItem} selectedOption={selection.selectedBaseOption} onSelect={(id) => onChange(groupId ?? '', id)} />}
    </div>
}
