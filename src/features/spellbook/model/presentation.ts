import { useInterfaceTranslation } from '@/app/i18n'
import { resources } from '@/app/i18n/resources'
import { useMeasurements } from '@/features/measurements'
import { formatMeasurement, measurementCategory } from '@/features/measurements/model/conversion'
import { tokenizeMeasurements } from '@/features/measurements/model/tokenize'
import { cleanInlineTags } from '@/features/catalog/model/items/resolve-entries'
import type { Spell } from './spells'

const englishOrdinals = new Intl.PluralRules('en-US', { type: 'ordinal' })
const ordinalSuffixes: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'st', two: 'nd', few: 'rd' }

export function useSpellLabels() {
    const { t, language } = useInterfaceTranslation()
    const preferences = useMeasurements()
    function label(value: string) {
        const key = ('spell.' + value) as keyof typeof resources['en-US']['translation']
        return Object.hasOwn(resources['en-US'].translation, key) ? t(key) : value
    }
    function measure(text: string) {
        return tokenizeMeasurements(text).map(token => typeof token === 'string' ? token
            : formatMeasurement(token, preferences[measurementCategory(token.unit)], language)).join('')
    }
    function amount(count: number, unit: string) {
        return count + ' ' + label(unit + (count > 1 ? 's' : ''))
    }
    function time(spell: Spell, full = false) {
        return spell.time.map(value => [amount(value.number, value.unit),
            full && value.condition && measure(cleanInlineTags(value.condition)), full && value.note,
        ].filter(Boolean).join(', ')).join(' / ')
    }
    function duration(spell: Spell) {
        return spell.duration.map(value => {
            const timed = value.duration
            if (!timed) return value.ends?.map(label).join(' / ') || label(value.type)
            return [value.concentration && label('concentration'), (value.concentration || timed.upTo ? label('upTo') + ' ' : '') + amount(timed.amount, timed.type)].filter(Boolean).join(', ')
        }).join(' / ')
    }
    function level(value: number) {
        if (value === 0) return label('cantrip')
        const suffix = language === 'pt-BR' ? 'º' : ordinalSuffixes[englishOrdinals.select(value)] ?? 'th'
        return `${value}${suffix}`
    }
    return { label, measure, time, duration, level }
}
