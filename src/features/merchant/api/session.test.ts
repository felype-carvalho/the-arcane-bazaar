import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { createMerchant, publicSnapshot } from '../model/merchant'
const mock = vi.hoisted(() => {
    class Emitter {
        events = new Map<string, ((...args: unknown[]) => void)[]>()
        on(event: string, listener: (...args: unknown[]) => void) { this.events.set(event, [...(this.events.get(event) ?? []), listener]); return this }
        emit(event: string, ...args: unknown[]) { this.events.get(event)?.forEach((listener) => listener(...args)) }
    }
    class Connection extends Emitter {
        open = true
        sent: unknown[] = []
        send(data: unknown) { this.sent.push(data) }
        close() { this.open = false; this.emit('close') }
    }
    const peers: FakePeer[] = []
    class FakePeer extends Emitter {
        destroyed = false
        connection = new Connection()
        constructor(..._args: unknown[]) { super(); peers.push(this) }
        connect() { return this.connection }
        reconnect() { }
        destroy() { this.destroyed = true }
    }
    return { peers, Peer: FakePeer, Connection }
})
vi.mock('peerjs', () => ({ Peer: mock.Peer }))
import { startSession, stopSession, updateSession, sessionState, joinSession } from './session'
beforeEach(() => { stopSession(); mock.peers.length = 0 })
afterEach(() => { stopSession(); vi.useRealTimers() })
describe('read-only PeerJS sessions', () => {
    it('serves a snapshot, synchronizes revisions and ignores edit commands', async () => {
        const merchant = createMerchant()
        merchant.name = 'Mira'
        await startSession(merchant.id, publicSnapshot(merchant, 'en-US'))
        const peer = mock.peers[0]
        peer.emit('open')
        expect(sessionState().code).toHaveLength(8)
        const connection = new mock.Connection()
        peer.emit('connection', connection); connection.emit('open')
        const first = connection.sent[0] as { revision: number; data: string }
        expect(JSON.parse(first.data).name).toBe('Mira')
        connection.emit('data', { type: 'edit', name: 'Attack' })
        expect(connection.sent).toHaveLength(1)
        vi.useFakeTimers()
        merchant.name = 'Borin'
        updateSession(merchant.id, publicSnapshot(merchant, 'en-US'))
        vi.advanceTimersByTime(500)
        expect((connection.sent[1] as { revision: number }).revision).toBeGreaterThan(first.revision)
        stopSession()
        expect(peer.destroyed).toBe(true)
        expect(sessionState().code).toBe('')
    })
    it('reassembles ordered revisions and rejects invalid and stale packets', async () => {
        vi.useFakeTimers()
        const receive = vi.fn()
        const status = vi.fn()
        const close = await joinSession('ABCDEFGH', receive, status)
        const peer = mock.peers[0]
        peer.emit('open'); peer.connection.emit('open')
        const snapshot = publicSnapshot(createMerchant(), 'en-US')
        const data = JSON.stringify(snapshot)
        const packet = { type: 'snapshot', version: 1, session: 'ABCDEFGH', revision: 2, chunks: 2 }
        peer.connection.emit('data', { ...packet, index: 1, data: data.slice(10) })
        expect(receive).not.toHaveBeenCalled()
        peer.connection.emit('data', { ...packet, index: 0, data: data.slice(0, 10) })
        expect(receive).toHaveBeenCalledWith(snapshot)
        peer.connection.emit('data', { ...packet, revision: 1, chunks: 1, index: 0, data })
        peer.connection.emit('data', { ...packet, revision: 3, chunks: 1, index: 0, data: '{}' })
        expect(receive).toHaveBeenCalledTimes(1)
        close()
        expect(peer.destroyed).toBe(true)
    })
})
