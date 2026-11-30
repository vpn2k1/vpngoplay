// Username + password accounts. Passwords are PBKDF2-hashed (Workers allow up to 100k iterations);
// a login returns a random bearer token, stored only as its SHA-256.
import type { Context, MiddlewareHandler } from 'hono'

export type Env = { Bindings: { DB: D1Database; ROOM: DurableObjectNamespace }; Variables: { user: User } }
export interface User {
  id: string
  username: string
  name: string
  avatar: string
}

const SESSION_MS = 60 * 24 * 3600 * 1000
const enc = new TextEncoder()
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')

export const randomHex = (bytes: number) => hex(crypto.getRandomValues(new Uint8Array(bytes)))
const sha256 = async (text: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(text)))

export async function hashPassword(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100_000 },
    key,
    256,
  )
  return hex(bits)
}

export async function createSession(db: D1Database, accountId: string) {
  const token = randomHex(32)
  await db
    .prepare('INSERT INTO sessions (token, account_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), accountId, Date.now() + SESSION_MS)
    .run()
  return token
}

export const bearer = (c: Context) =>
  c.req.header('Authorization')?.replace(/^Bearer /, '') || c.req.query('token') || ''

export async function findUser(db: D1Database, token: string): Promise<User | null> {
  if (!token) return null
  return db
    .prepare(
      `SELECT a.id, a.username, a.name, a.avatar FROM sessions s JOIN accounts a ON a.id = s.account_id
       WHERE s.token = ? AND s.expires_at > ?`,
    )
    .bind(await sha256(token), Date.now())
    .first<User>()
}

export async function endSession(db: D1Database, token: string) {
  await db.prepare('DELETE FROM sessions WHERE token = ?').bind(await sha256(token)).run()
}

export const requireUser: MiddlewareHandler<Env> = async (c, next) => {
  const user = await findUser(c.env.DB, bearer(c))
  if (!user) return c.json({ error: 'not_signed_in' }, 401)
  c.set('user', user)
  await next()
}
