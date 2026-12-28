import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const source = resolve(process.argv[2] ?? '../5etools-src', 'data')
const destination = resolve('src/features/spellbook/data')
const read = file => JSON.parse(readFileSync(resolve(source, file), 'utf8'))
const index = read('spells/index.json')
const lookup = read('generated/gendata-spell-source-lookup.json')
const files = new Map([['index.json', index], ['gendata-spell-source-lookup.json', lookup]])
const ids = new Set()
for (const [code, file] of Object.entries(index)) {
    if (!/^spells-[\w-]+\.json$/.test(file)) throw new Error(file)
    const data = read('spells/' + file)
    if (!data.spell?.length) throw new Error(file)
    for (const spell of data.spell) {
        const id = [spell.name, code].join('|').toLowerCase()
        if (ids.has(id) || spell.source !== code || !spell.name || !spell.time?.length ||
            !spell.range || !spell.duration?.length || !spell.entries || !spell.components ||
            !Number.isInteger(spell.level) || !'ACDEINTV'.includes(spell.school)) throw new Error(id)
        ids.add(id)
    }
    files.set(file, data)
}
if (!lookup.phb?.fireball?.class) throw new Error('Invalid spell class lookup')
mkdirSync(destination, { recursive: true })
for (const [file, data] of files) writeFileSync(resolve(destination, file), JSON.stringify(data, null, 4) + '\n')
console.log(ids.size, 'spells')
