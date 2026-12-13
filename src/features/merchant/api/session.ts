import { isPortrait } from '../model/portrait'
import { validItem } from '../model/merchant'
import type { Peer, DataConnection, PeerOptions } from 'peerjs'
import type { MerchantPublicSnapshot } from '../types'

export type SessionState = { code: string; count: number; status: 'connecting' | 'online' | 'offline' }
let host: Peer | undefined
let lifecycle = 0
const lastPhotos = new WeakMap<DataConnection, string>()
let activeMerchant = ''
let snapshot: MerchantPublicSnapshot | undefined
let revision = 0
let broadcastTimer: ReturnType<typeof setTimeout> | undefined
let state: SessionState = { code: '', count: 0, status: 'offline' }
const listeners = new Set<() => void>()
const connections = new Set<DataConnection>()
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const prefix = 'arcane-bazaar-'
const notify = () => listeners.forEach((listener) => listener())
export const sessionState = () => state
export const sessionMerchant = () => activeMerchant
export function subscribeSession(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } }
function options(): PeerOptions {
    const host = import.meta.env.VITE_PEER_HOST as string | undefined
    const ice = import.meta.env.VITE_PEER_ICE_SERVERS as string | undefined
    return { ...(host ? { host, port: 443, secure: true, path: import.meta.env.VITE_PEER_PATH || '/' } : {}), ...(ice ? { config: { iceServers: JSON.parse(ice) as RTCIceServer[] } } : {}) }
}
export function stopSession() {
    lifecycle++
    if (broadcastTimer) clearTimeout(broadcastTimer)
    broadcastTimer = undefined
    connections.forEach((connection) => { if (connection.open) connection.send({ type: 'closed', version: 1 }); connection.close() })
    connections.clear()
    host?.destroy(); host = undefined; activeMerchant = ''; snapshot = undefined
    state = { code: '', count: 0, status: 'offline' }; notify()
}
function transmit(connection: DataConnection) {
    if (!snapshot || !connection.open) return
    const photoUnchanged = lastPhotos.get(connection) === snapshot.photo
    const data = JSON.stringify(photoUnchanged ? { ...snapshot, photo: '' } : snapshot)
    lastPhotos.set(connection, snapshot.photo)
    const size = 4096 // UTF-16 chunks stay below 16 KiB, including JSON escaping.
    const chunks = Math.ceil(data.length / size)
    for (let index = 0; index < chunks; index++) connection.send({ type: 'snapshot', photoUnchanged, version: 1, session: state.code, revision, index, chunks, data: data.slice(index * size, (index + 1) * size) })
}
export function updateSession(id: string, next: MerchantPublicSnapshot) {
    if (activeMerchant !== id) return
    snapshot = next
    if (broadcastTimer) clearTimeout(broadcastTimer)
    broadcastTimer = setTimeout(() => { broadcastTimer = undefined; revision++; connections.forEach(transmit) }, 500)
}
export async function startSession(id: string, next: MerchantPublicSnapshot) {
    stopSession()
    const currentLifecycle = lifecycle
    const { Peer } = await import('peerjs')
    if (currentLifecycle !== lifecycle) return
    activeMerchant = id; snapshot = next; revision = 1
    const start = (attempt: number) => {
        const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), (value) => alphabet[value % alphabet.length]).join('')
        state = { code, count: 0, status: 'connecting' }; notify()
        const peer = new Peer(prefix + code, options()); host = peer
        peer.on('open', () => { if (host !== peer) return; state = { ...state, status: 'online' }; notify() })
        peer.on('disconnected', () => { if (host !== peer) return; state = { ...state, status: 'offline' }; notify(); if (!peer.destroyed) peer.reconnect() })
        peer.on('error', (error) => {
            if (host !== peer) return
            if (error.type === 'unavailable-id' && attempt < 4) { peer.destroy(); start(attempt + 1); return }
            state = { ...state, status: 'offline' }; notify()
        })
        peer.on('connection', (connection) => {
            connection.on('open', () => { connections.add(connection); state = { ...state, count: connections.size }; notify(); transmit(connection) })
            connection.on('data', (message) => { if (typeof message === 'object' && message !== null && 'type' in message && message.type === 'request') transmit(connection) })
            const close = () => { connections.delete(connection); state = { ...state, count: connections.size }; notify() }
            connection.on('close', close); connection.on('error', close)
        })
    }
    start(0)
}
export function validSnapshot(value: unknown): value is MerchantPublicSnapshot {
    if (!value || typeof value !== 'object') return false
    const data = value as MerchantPublicSnapshot
    try { return data.version === 1 && typeof data.name === 'string' && typeof data.location === 'string' && (data.alignment === undefined || typeof data.alignment === 'string') && (data.species === undefined || typeof data.species === 'string') && (data.race === undefined || typeof data.race === 'string') && isPortrait(data.photo) && (data.cash === undefined || Number.isFinite(data.cash) && data.cash >= 0) && (data.showSellingPrices === undefined || typeof data.showSellingPrices === 'boolean') && Array.isArray(data.inventory) && data.inventory.every((entry) => typeof entry.id === 'string' && (entry.item === undefined || validItem(entry.item)) && typeof entry.name === 'string' && typeof entry.description === 'string' && typeof entry.rarity === 'string' && typeof entry.type === 'string' && Number.isSafeInteger(entry.quantity) && entry.quantity >= 0 && (entry.price === null || Number.isFinite(entry.price) && entry.price >= 0) && (entry.sellPrice === undefined || entry.sellPrice === null || Number.isFinite(entry.sellPrice) && entry.sellPrice >= 0))
    } catch { return false }
}
export async function joinSession(code: string, receive: (data: MerchantPublicSnapshot) => void, status: (value: string) => void): Promise<() => void> {
    const { Peer } = await import('peerjs')
    const peer = new Peer(options())
    let disposed = false
    let connection: DataConnection | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    let retries = 0
    let latest = -1
    let lastPhoto = ''
    let pending: { revision: number; chunks: number; parts: Map<number, string>; length: number } | undefined
    const retry = () => {
        status('offline')
        if (disposed || timer || retries >= 4) return
        timer = setTimeout(() => { timer = undefined; connect() }, [1000, 2000, 5000, 10000][retries++])
    }
    const connect = () => {
        if (disposed) return
        const previous = connection; connection = undefined; previous?.close(); pending = undefined
        status('connecting')
        const current = peer.connect(prefix + code, { serialization: 'json', reliable: true })
        connection = current
        current.on('open', () => { if (timer) clearTimeout(timer); timer = undefined; status('online'); current.send({ type: 'request', version: 1 }) })
        current.on('data', (message: unknown) => {
            if (!message || typeof message !== 'object') return
            const m = message as Record<string, unknown>
            if (m.type === 'closed' && m.version === 1) { disposed = true; status('offline'); current.close(); peer.destroy(); return }
            if (m.type !== 'snapshot' || m.version !== 1 || m.session !== code || !Number.isSafeInteger(m.revision) || (m.revision as number) <= latest || !Number.isInteger(m.chunks) || (m.chunks as number) < 1 || (m.chunks as number) > 5000 || !Number.isInteger(m.index) || (m.index as number) < 0 || (m.index as number) >= (m.chunks as number) || typeof m.data !== 'string' || m.data.length > 4096) return
            if (pending && (m.revision as number) < pending.revision) return
            if (!pending || pending.revision !== m.revision) pending = { revision: m.revision as number, chunks: m.chunks as number, parts: new Map(), length: 0 }
            if (pending.chunks !== m.chunks || pending.parts.has(m.index as number)) return
            pending.length += m.data.length
            if (pending.length > 20 * 1024 * 1024) { pending = undefined; return }
            pending.parts.set(m.index as number, m.data)
            if (pending.parts.size === pending.chunks) {
                try {
                    const data: unknown = JSON.parse(Array.from({ length: pending.chunks }, (_, index) => pending!.parts.get(index)).join(''))
                    if (validSnapshot(data)) { if (m.photoUnchanged === true) data.photo = lastPhoto; else lastPhoto = data.photo; latest = pending.revision; retries = 0; receive(data); status('online') }
                } catch { /* Invalid packets never replace the last valid view. */ }
                pending = undefined
            }
        })
        current.on('close', () => { if (current === connection) retry() }); current.on('error', retry)
        timer = setTimeout(() => { timer = undefined; if (!current.open) { current.close(); retry() } }, 10000)
    }
    peer.on('open', connect); peer.on('error', retry); peer.on('disconnected', retry)
    return () => { disposed = true; if (timer) clearTimeout(timer); connection?.close(); peer.destroy() }
}
