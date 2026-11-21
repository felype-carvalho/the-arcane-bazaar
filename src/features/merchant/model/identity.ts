export const ALIGNMENTS = ['lawfulGood', 'neutralGood', 'chaoticGood', 'lawfulNeutral', 'neutral', 'chaoticNeutral', 'lawfulEvil', 'neutralEvil', 'chaoticEvil', 'unaligned'] as const
export const SPECIES = ['Aasimar', 'Dragonborn', 'Dwarf', 'Elf', 'Gnome', 'Goliath', 'Halfling', 'Human', 'Orc', 'Tiefling'] as const
const legacyAlignments = ['Lawful Good', 'Neutral Good', 'Chaotic Good', 'Lawful Neutral', 'Neutral', 'Chaotic Neutral', 'Lawful Evil', 'Neutral Evil', 'Chaotic Evil', 'Unaligned']
export function alignmentValue(value?: string): string {
    if (!value) return 'unaligned'
    const index = legacyAlignments.findIndex((label) => label.toLowerCase() === value.toLowerCase())
    return index >= 0 ? ALIGNMENTS[index] : value
}
export function generateIdentity(random: () => number = Math.random) {
    const pick = <T,>(values: readonly T[]) => values[Math.floor(random() * values.length)]
    return { name: `${pick(['Mira', 'Aldric', 'Thalia', 'Borin', 'Neris', 'Orin'])} ${pick(['Amberfall', 'Ironbrook', 'Moonvale', 'Ashwood'])}`, locationIndex: Math.floor(random() * 4), alignment: pick(ALIGNMENTS), species: pick(SPECIES) }
}
