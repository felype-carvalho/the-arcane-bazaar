import { defaultMeasurements } from '@/features/measurements/model/preferences'
import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, it } from 'vitest'
import { ALL_SOURCE_CODES } from '@/features/catalog'
import { parseSettingsBackup, serializeSettingsBackup } from '../model/settings-backup'
import { createSettingsStorage, PROFILES_RECORD_KEY, SETTINGS_DATABASE_NAME, SETTINGS_DATABASE_VERSION, SETTINGS_RECORD_KEY, SETTINGS_STORE_NAME } from './settings-database'

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = factory.open(SETTINGS_DATABASE_NAME, SETTINGS_DATABASE_VERSION)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
    })
}

async function readStoredSettings(factory: IDBFactory): Promise<unknown> {
    const database = await openDatabase(factory)
    const transaction = database.transaction(SETTINGS_STORE_NAME, 'readonly')
    const request = transaction.objectStore(SETTINGS_STORE_NAME).get(SETTINGS_RECORD_KEY)
    const result = await new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
    })
    database.close()
    return result
}

describe('settings IndexedDB storage', () => {
    it('migrates legacy source choices into the Default profile', async () => {
        const factory = new IDBFactory()
        const storage = createSettingsStorage(factory)
        await storage.save({ measurements: defaultMeasurements('en-US'), selectedSources: ['DMG'] })

        const state = await storage.loadProfiles!()
        expect(state.activeProfileId).toBe('default')
        expect(state.profiles).toHaveLength(1)
        expect(state.profiles[0].settings.selectedSources).toEqual(['DMG'])
        expect(state.profiles[0].catalog.pageSize).toBe(20)
        expect(await readStoredSettings(factory)).toBeUndefined()
        const database = await openDatabase(factory)
        const transaction = database.transaction(SETTINGS_STORE_NAME, 'readonly')
        expect(await new Promise((resolve) => {
            const request = transaction.objectStore(SETTINGS_STORE_NAME).get(PROFILES_RECORD_KEY)
            request.onsuccess = () => resolve(request.result)
        })).toEqual(state)
        database.close()
        await storage.close?.()
    })

    it('keeps each profile separate across connections and resets them together', async () => {
        const factory = new IDBFactory()
        const first = createSettingsStorage(factory)
        const initial = await first.loadProfiles!()
        const custom = {
            ...initial.profiles[0], id: 'custom', name: 'Campaign',
            settings: { measurements: defaultMeasurements('en-US'), selectedSources: ['XDMG'] },
            catalog: { ...initial.profiles[0].catalog, pageSize: 50, filters: { ...initial.profiles[0].catalog.filters, search: 'sword', noSourcesSelected: true as const } },
        }
        await first.saveProfiles!({ profiles: [...initial.profiles, custom], activeProfileId: custom.id })
        await first.close?.()

        const second = createSettingsStorage(factory)
        const restored = await second.loadProfiles!()
        expect(restored.activeProfileId).toBe('custom')
        expect(restored.profiles[0].settings.selectedSources).toEqual(ALL_SOURCE_CODES)
        expect(restored.profiles[0].catalog.filters).not.toHaveProperty('noSourcesSelected')
        expect(restored.profiles[1].catalog).toMatchObject({ pageSize: 50, filters: { search: 'sword', sources: [], noSourcesSelected: true } })
        expect(await second.resetProfiles!()).toMatchObject({ activeProfileId: 'default', profiles: [{ name: 'Default' }] })
        expect((await second.loadProfiles!()).profiles).toHaveLength(1)
        await second.close?.()
    })
    it('keeps persisted profile states compatible with backup export and import', async () => {
        const sourceStorage = createSettingsStorage(new IDBFactory())
        const initial = await sourceStorage.loadProfiles!()
        const state = {
            ...initial,
            profiles: initial.profiles.map((profile) => ({
                ...profile,
                catalog: {
                    ...profile.catalog,
                    filters: { ...profile.catalog.filters, sources: ['JttRC', 'unknown'] },
                },
            })),
        }
        await sourceStorage.saveProfiles!(state)
        const persisted = await sourceStorage.loadProfiles!()
        expect(persisted.profiles[0].catalog.filters.sources).toEqual(['JTTRC'])

        const imported = parseSettingsBackup(serializeSettingsBackup(persisted))
        const destinationStorage = createSettingsStorage(new IDBFactory())
        await destinationStorage.saveProfiles!(imported)
        expect(await destinationStorage.loadProfiles!()).toEqual(persisted)
        await sourceStorage.close?.()
        await destinationStorage.close?.()
    })
    it('creates the database and selects every source when no record exists', async () => {
        const factory = new IDBFactory()
        const storage = createSettingsStorage(factory)

        await expect(storage.load()).resolves.toEqual({ measurements: defaultMeasurements('en-US'), selectedSources: ALL_SOURCE_CODES })
        expect(await readStoredSettings(factory)).toEqual({ measurements: defaultMeasurements('en-US'), selectedSources: ALL_SOURCE_CODES })
        await storage.close?.()
    })

    it('persists normalized settings for a later connection', async () => {
        const factory = new IDBFactory()
        const firstStorage = createSettingsStorage(factory)
        await firstStorage.save({ measurements: defaultMeasurements('en-US'), selectedSources: ['xdmg', 'DMG', 'unknown', 'DMG'] })
        await firstStorage.close?.()

        const secondStorage = createSettingsStorage(factory)
        await expect(secondStorage.load()).resolves.toEqual({ measurements: defaultMeasurements('en-US'), selectedSources: ['DMG', 'XDMG'] })
        await secondStorage.close?.()
    })

    it('discards excluded sources from an existing stored selection', async () => {
        const factory = new IDBFactory()
        const storage = createSettingsStorage(factory)
        await storage.load()
        await storage.close?.()

        const database = await openDatabase(factory)
        const transaction = database.transaction(SETTINGS_STORE_NAME, 'readwrite')
        transaction.objectStore(SETTINGS_STORE_NAME).put({ measurements: defaultMeasurements('en-US'), selectedSources: ['DMG', 'HF', 'CaBoMP'] }, SETTINGS_RECORD_KEY)
        await new Promise<void>((resolve, reject) => {
            transaction.oncomplete = () => resolve()
            transaction.onerror = () => reject(transaction.error)
        })
        database.close()

        const reloadedStorage = createSettingsStorage(factory)
        await expect(reloadedStorage.load()).resolves.toEqual({ measurements: defaultMeasurements('en-US'), selectedSources: ['DMG'] })
        await reloadedStorage.close?.()
        expect(await readStoredSettings(factory)).toEqual({ measurements: defaultMeasurements('en-US'), selectedSources: ['DMG'] })
    })

    it('discards and rewrites a legacy stored record with the new defaults', async () => {
        const factory = new IDBFactory()
        const storage = createSettingsStorage(factory)
        await storage.load()
        await storage.close?.()

        const database = await openDatabase(factory)
        const transaction = database.transaction(SETTINGS_STORE_NAME, 'readwrite')
        transaction.objectStore(SETTINGS_STORE_NAME).put({ legacyContentEnabled: false }, SETTINGS_RECORD_KEY)
        await new Promise<void>((resolve, reject) => {
            transaction.oncomplete = () => resolve()
            transaction.onerror = () => reject(transaction.error)
        })
        database.close()

        const reloadedStorage = createSettingsStorage(factory)
        await expect(reloadedStorage.load()).resolves.toEqual({ measurements: defaultMeasurements('en-US'), selectedSources: ALL_SOURCE_CODES })
        await reloadedStorage.close?.()
        expect(await readStoredSettings(factory)).toEqual({ measurements: defaultMeasurements('en-US'), selectedSources: ALL_SOURCE_CODES })
    })

    it('falls back to defaults for an invalid stored record', async () => {
        const factory = new IDBFactory()
        const storage = createSettingsStorage(factory)
        await storage.save({ measurements: defaultMeasurements('en-US'), selectedSources: ['DMG'] })
        await storage.close?.()

        const database = await openDatabase(factory)
        const transaction = database.transaction(SETTINGS_STORE_NAME, 'readwrite')
        transaction.objectStore(SETTINGS_STORE_NAME).put({ measurements: defaultMeasurements('en-US'), selectedSources: [false] }, SETTINGS_RECORD_KEY)
        await new Promise<void>((resolve, reject) => {
            transaction.oncomplete = () => resolve()
            transaction.onerror = () => reject(transaction.error)
        })
        database.close()

        const reloadedStorage = createSettingsStorage(factory)
        await expect(reloadedStorage.load()).resolves.toEqual({ measurements: defaultMeasurements('en-US'), selectedSources: ALL_SOURCE_CODES })
        await reloadedStorage.close?.()
    })

    it('deletes, recreates, and resets the application database', async () => {
        const factory = new IDBFactory()
        const storage = createSettingsStorage(factory)
        await storage.save({ measurements: defaultMeasurements('en-US'), selectedSources: ['XDMG'] })

        await expect(storage.reset()).resolves.toEqual({ measurements: defaultMeasurements('en-US'), selectedSources: ALL_SOURCE_CODES })
        await expect(storage.load()).resolves.toEqual({ measurements: defaultMeasurements('en-US'), selectedSources: ALL_SOURCE_CODES })
        await storage.close?.()
    })
})
