import { Checkbox } from '@/components/ui/Checkbox'
import { Columns2, Columns3, ListPlus, Pilcrow, Rows3, Table2, Trash2 } from 'lucide-react'
import { useInterfaceTranslation } from '@/app/i18n'
import type { Item } from '@/features/catalog/types'
import type { ItemDescriptionBlock, ItemInformation } from '@/features/catalog/types/catalog'
import { CATEGORIES, CATEGORY_ICONS } from '@/features/catalog/model/items/categories'
import { merchantAction, merchantColors } from './merchant-actions'

const informationFields = ['weaponInformation', 'armorInformation', 'vehicleInformation', 'mountInformation', 'spellcastingFocusInformation'] as const
export type AdvancedItemRemoval = 'removeField' | 'removeParagraph' | 'removeTable' | 'removeRow' | 'removeColumn'

export function AdvancedItemFields({ item, onChange, onConfirmRemoval }: {
    item: Item
    onChange: (patch: Partial<Item>) => void
    onConfirmRemoval: (action: AdvancedItemRemoval, apply: () => void) => void
}) {
    const { t, label } = useInterfaceTranslation()
    const fieldClass = 'field mt-1 w-full'
    const textareaClass = fieldClass + ' min-h-16 resize-y py-2!'
    const textField = (key: 'subtype' | 'weight' | 'source' | 'attunementRequirement') => <label className="block text-sm text-gold">{t(`merchant.field.${key}`)}<input className={fieldClass} value={item[key] ?? ''} onChange={(event) => onChange({ [key]: event.target.value })} /></label>
    const updateBlocks = (blocks: ItemDescriptionBlock[]) => onChange({ descriptionBlocks: blocks, description: blocks.map((block) => block.type === 'paragraph' ? block.text : [block.caption, block.columns.join(' | '), ...block.rows.map((row) => row.join(' | '))].filter(Boolean).join('\n')).join('\n\n') })
    return <div className="space-y-5">
        <fieldset><legend className="text-sm text-gold">{t('merchant.field.categories')}</legend><div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">{[...CATEGORIES].sort((a, b) => label(a).localeCompare(label(b))).map((category) => <label key={category} className="flex items-center gap-2 text-xs"><Checkbox checked={item.categories.includes(category)} disabled={category === item.category} onChange={(event) => onChange({ categories: event.target.checked ? [...item.categories, category] : item.categories.filter((value) => value !== category) })} /><span aria-hidden="true">{CATEGORY_ICONS[category]}</span><span>{label(category)}</span></label>)}</div></fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
            {textField('subtype')}{textField('weight')}{textField('source')}
            <label className="text-sm text-gold">{t('merchant.field.sourcePage')}<input className={fieldClass} type="number" min={0} step={1} value={item.sourcePage ?? ''} onChange={(event) => onChange({ sourcePage: event.target.value === '' ? undefined : Number(event.target.value) })} /></label>
            <label className="text-sm text-gold">{t('merchant.field.edition')}<select className={fieldClass} value={item.edition} onChange={(event) => onChange({ edition: event.target.value as Item['edition'] })}>{(['classic', 'one', 'unspecified'] as const).map((value) => <option key={value} value={value}>{t(`merchant.edition.${value}`)}</option>)}</select></label>
            <label className="text-sm text-gold">{t('merchant.field.availability')}<select className={fieldClass} value={item.availability} onChange={(event) => onChange({ availability: event.target.value as Item['availability'] })}>{(['Available', 'Limited', 'Unavailable'] as const).map((value) => <option key={value} value={value}>{label(value)}</option>)}</select></label>
            <label className="flex items-center gap-2 text-sm text-gold"><Checkbox checked={item.attunement} onChange={(event) => onChange({ attunement: event.target.checked })} />{t('merchant.field.attunement')}</label>
            {textField('attunementRequirement')}
        </div>
        {(['tags', 'properties', 'characteristics'] as const).map((key) => <label key={key} className="block text-sm text-gold">{t(`merchant.field.${key}`)}<span className="ml-2 text-xs text-muted">{t('merchant.onePerLine')}</span><textarea className={textareaClass} value={(item[key] ?? []).join('\n')} onChange={(event) => onChange({ [key]: event.target.value.split('\n') })} /></label>)}
        {informationFields.map((key) => <fieldset key={key} className="space-y-2 rounded border border-border p-3"><legend className="text-sm text-gold">{t(`merchant.field.${key}`)}</legend>
            {(item[key] ?? []).map((entry, index) => <div key={index} className="flex flex-wrap gap-2">
                {(['label', 'value'] as const).map((field) => <label key={field} className="min-w-32 flex-1 text-xs text-muted">{t(`merchant.${field}`)}<input className={fieldClass} value={entry[field]} onChange={(event) => onChange({ [key]: item[key]?.map((current, position): ItemInformation => position === index ? { ...current, [field]: event.target.value } : current) })} /></label>)}
                <button type="button" className={`${merchantAction} ${merchantColors.red} self-end`} onClick={() => onConfirmRemoval('removeField', () => onChange({ [key]: item[key]?.filter((_, position) => position !== index) }))}><Trash2 size={14} aria-hidden="true" />{t('merchant.remove')}</button>
            </div>)}
            <button type="button" className={`${merchantAction} ${merchantColors.blue}`} onClick={() => onChange({ [key]: [...(item[key] ?? []), { label: '', value: '' }] })}><ListPlus size={14} aria-hidden="true" />{t('merchant.addField')}</button>
        </fieldset>)}
        <fieldset className="space-y-3"><legend className="text-sm text-gold">{t('merchant.descriptionBlocks')}</legend>
            {(item.descriptionBlocks ?? []).map((block, index, blocks) => <div key={index} className="space-y-2 rounded border border-border p-3">
                {block.type === 'paragraph' ? <label className="block text-sm text-gold">{t('merchant.paragraph')}<textarea className={textareaClass} value={block.text} onChange={(event) => updateBlocks(blocks.map((current, position) => position === index ? { ...block, text: event.target.value } : current))} /></label> : <>
                    <label className="block text-sm text-gold">{t('merchant.caption')}<input className={fieldClass} value={block.caption ?? ''} onChange={(event) => updateBlocks(blocks.map((current, position) => position === index ? { ...block, caption: event.target.value } : current))} /></label>
                    <h3 className="text-sm font-semibold text-gold">{t('merchant.table')}</h3>
                    <div className="overflow-x-auto"><table className="w-full"><thead><tr>{block.columns.map((column, columnIndex) => <th key={columnIndex}><input aria-label={`${t('merchant.column')} ${columnIndex + 1}`} className="field min-w-24 w-full" value={column} onChange={(event) => updateBlocks(blocks.map((current, position) => position === index ? { ...block, columns: block.columns.map((value, cell) => cell === columnIndex ? event.target.value : value) } : current))} /></th>)}<th /></tr></thead><tbody>{block.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}><input aria-label={`${t('merchant.row')} ${rowIndex + 1}, ${t('merchant.column')} ${cellIndex + 1}`} className="field min-w-24 w-full" value={cell} onChange={(event) => updateBlocks(blocks.map((current, position) => position === index ? { ...block, rows: block.rows.map((values, rowPosition) => rowPosition === rowIndex ? values.map((value, columnPosition) => columnPosition === cellIndex ? event.target.value : value) : values) } : current))} /></td>)}<td><button type="button" className={`${merchantAction} ${merchantColors.red}`} onClick={() => onConfirmRemoval('removeRow', () => updateBlocks(blocks.map((current, position) => position === index ? { ...block, rows: block.rows.filter((_, rowPosition) => rowPosition !== rowIndex) } : current)))}><Trash2 size={14} aria-hidden="true" />{t('merchant.removeRow')}</button></td></tr>)}</tbody></table></div>
                    <div className="flex flex-wrap gap-2">
                        <button type="button" className={`${merchantAction} ${merchantColors.blue}`} onClick={() => updateBlocks(blocks.map((current, position) => position === index ? { ...block, rows: [...block.rows, block.columns.map(() => '')] } : current))}><Rows3 size={14} aria-hidden="true" />{t('merchant.addRow')}</button>
                        <button type="button" className={`${merchantAction} ${merchantColors.blue}`} onClick={() => updateBlocks(blocks.map((current, position) => position === index ? { ...block, columns: [...block.columns, ''], rows: block.rows.map((row) => [...row, '']) } : current))}><Columns3 size={14} aria-hidden="true" />{t('merchant.addColumn')}</button>
                        <button type="button" className={`${merchantAction} ${merchantColors.red}`} disabled={block.columns.length <= 1} onClick={() => onConfirmRemoval('removeColumn', () => updateBlocks(blocks.map((current, position) => position === index ? { ...block, columns: block.columns.slice(0, -1), rows: block.rows.map((row) => row.slice(0, -1)) } : current)))}><Columns2 size={14} aria-hidden="true" />{t('merchant.removeColumn')}</button>
                    </div>
                </>}
                <button type="button" className={`${merchantAction} ${merchantColors.red}`} onClick={() => onConfirmRemoval(block.type === 'paragraph' ? 'removeParagraph' : 'removeTable', () => updateBlocks(blocks.filter((_, position) => position !== index)))}><Trash2 size={14} aria-hidden="true" />{t('merchant.remove')}</button>
            </div>)}
            <div className="flex flex-wrap gap-2"><button type="button" className={`${merchantAction} ${merchantColors.cyan}`} onClick={() => updateBlocks([...(item.descriptionBlocks ?? []), { type: 'paragraph', text: '' }])}><Pilcrow size={14} aria-hidden="true" />{t('merchant.addParagraph')}</button><button type="button" className={`${merchantAction} ${merchantColors.lightGreen}`} onClick={() => updateBlocks([...(item.descriptionBlocks ?? []), { type: 'table', columns: ['', ''], rows: [['', '']] }])}><Table2 size={14} aria-hidden="true" />{t('merchant.addTable')}</button></div>
        </fieldset>
    </div>
}
