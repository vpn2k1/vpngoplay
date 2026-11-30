// A room of the "Chơi cùng" tab: one Durable Object per 6-digit code. Clients connect with a
// WebSocket, say who they are ({k:'join', member}) and send messages ({k:'msg', message}); the room
// lists the members (presence) and relays every message to everyone, the sender included.
import { DurableObject } from 'cloudflare:workers'

const MAX_MEMBERS = 12
const MAX_MESSAGE = 64 * 1024

export class Room extends DurableObject {
  async fetch(request: Request) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 })
    if (this.ctx.getWebSockets().length >= MAX_MEMBERS) return new Response('room full', { status: 409 })
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    return new Response(null, { status: 101, webSocket: client })
  }

  private members() {
    return this.ctx.getWebSockets().flatMap((ws) => (ws.readyState === 1 ? (ws.deserializeAttachment() ?? []) : []))
  }

  private broadcast(data: string) {
    for (const ws of this.ctx.getWebSockets()) if (ws.readyState === 1) ws.send(data)
  }

  webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) return
    let m: { k?: string; member?: { id?: string }; message?: unknown }
    try {
      m = JSON.parse(raw)
    } catch {
      return
    }
    if (m.k === 'join' && typeof m.member?.id === 'string') {
      ws.serializeAttachment(m.member)
      this.broadcast(JSON.stringify({ k: 'members', members: this.members() }))
    } else if (m.k === 'msg' && ws.deserializeAttachment()) {
      this.broadcast(JSON.stringify({ k: 'msg', message: m.message }))
    }
  }

  webSocketClose(ws: WebSocket) {
    // Whoever is closing no longer counts; ws.readyState is not OPEN here.
    try {
      ws.close()
    } catch {
      // already closed
    }
    this.broadcast(JSON.stringify({ k: 'members', members: this.members() }))
  }

  webSocketError(ws: WebSocket) {
    this.webSocketClose(ws)
  }
}
