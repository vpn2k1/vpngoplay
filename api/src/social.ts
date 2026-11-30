// Accounts, progress sync, leaderboards, community questions and rooms. Everything here is per user
// and never cached (unlike the content in index.ts). Errors are `{ error: <code> }`; the web app
// turns the codes into messages.
//
//   POST /v1/auth/signup {username,password,name}   POST /v1/auth/login   POST /v1/auth/logout
//   GET  /v1/me                                     PUT /v1/me/profile {name?,avatar?}   PUT /v1/me/progress {data}
//   GET  /v1/leaderboard?kind=xp&period=week|all    GET /v1/leaderboard?kind=game&game=…
//   GET  /v1/questions/ids?lang&filter              GET /v1/questions?ids=1,2     POST /v1/questions
//   POST /v1/questions/:id/answer|retry {choice}    DELETE /v1/questions/:id
//   GET  /v1/rooms/:code?token=…                    WebSocket (see room.ts)
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { bearer, createSession, endSession, hashPassword, randomHex, requireUser, type Env, type User } from './auth'

const USERNAME = /^[a-z0-9_]{3,20}$/
const GAME = /^[a-z]{2,20}$/
const LANGS = new Set(['en', 'ja', 'zh'])
const DAILY_POSTS = 20
const MAX_PROGRESS = 400_000
const DAY = 86_400_000

export const social = new Hono<Env>()
social.use('*', cors({ origin: '*', allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'], allowHeaders: ['Authorization', 'Content-Type'] }))

const str = (v: unknown, min: number, max: number) =>
  typeof v === 'string' && v.trim().length >= min && v.trim().length <= max ? v.trim() : null
const body = async (c: { req: { json: () => Promise<unknown> } }) =>
  ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>

// ---- accounts ----------------------------------------------------------------------------------

const session = (user: User, token: string) => ({
  token,
  user: { id: user.id, username: user.username },
  profile: { name: user.name, avatar: user.avatar },
})

social.post('/auth/signup', async (c) => {
  const b = await body(c)
  const username = typeof b.username === 'string' ? b.username.trim().toLowerCase() : ''
  const password = typeof b.password === 'string' ? b.password : ''
  const name = str(b.name, 1, 32) ?? username
  if (!USERNAME.test(username)) return c.json({ error: 'invalid_username' }, 400)
  if (password.length < 6 || password.length > 100) return c.json({ error: 'weak_password' }, 400)
  const id = crypto.randomUUID()
  const salt = randomHex(16)
  const added = await c.env.DB.prepare(
    'INSERT OR IGNORE INTO accounts (id, username, salt, hash, name, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(id, username, salt, await hashPassword(password, salt), name, Date.now())
    .run()
  if (!added.meta.changes) return c.json({ error: 'username_taken' }, 409)
  const token = await createSession(c.env.DB, id)
  return c.json(session({ id, username, name, avatar: '🙂' }, token))
})

social.post('/auth/login', async (c) => {
  const b = await body(c)
  const username = typeof b.username === 'string' ? b.username.trim().toLowerCase() : ''
  const password = typeof b.password === 'string' ? b.password : ''
  const row = await c.env.DB.prepare('SELECT id, username, name, avatar, salt, hash FROM accounts WHERE username = ?')
    .bind(username)
    .first<User & { salt: string; hash: string }>()
  // Hash even for an unknown name so both failures take the same time.
  const hash = await hashPassword(password, row?.salt ?? 'x')
  if (!row || hash !== row.hash) return c.json({ error: 'invalid_credentials' }, 401)
  return c.json(session(row, await createSession(c.env.DB, row.id)))
})

social.post('/auth/logout', async (c) => {
  await endSession(c.env.DB, bearer(c))
  return c.json({ ok: true })
})

social.get('/me', requireUser, async (c) => {
  const user = c.get('user')
  const row = await c.env.DB.prepare('SELECT data FROM accounts WHERE id = ?').bind(user.id).first<{ data: string | null }>()
  return c.json({ ...session(user, ''), data: row?.data ? JSON.parse(row.data) : null })
})

social.put('/me/profile', requireUser, async (c) => {
  const b = await body(c)
  const user = c.get('user')
  const name = b.name === undefined ? user.name : str(b.name, 1, 32)
  const avatar = b.avatar === undefined ? user.avatar : str(b.avatar, 1, 16)
  if (!name || !avatar) return c.json({ error: 'invalid_profile' }, 400)
  await c.env.DB.prepare('UPDATE accounts SET name = ?, avatar = ? WHERE id = ?').bind(name, avatar, user.id).run()
  return c.json({ name, avatar })
})

social.put('/me/progress', requireUser, async (c) => {
  const text = await c.req.text()
  if (text.length > MAX_PROGRESS) return c.json({ error: 'too_large' }, 413)
  let data: { data?: { v?: number } }
  try {
    data = JSON.parse(text)
  } catch {
    return c.json({ error: 'invalid_json' }, 400)
  }
  if (data.data?.v !== 1) return c.json({ error: 'invalid_progress' }, 400)
  await c.env.DB.prepare('UPDATE accounts SET data = ? WHERE id = ?')
    .bind(JSON.stringify(data.data), c.get('user').id)
    .run()
  return c.json({ ok: true })
})

// ---- leaderboards -------------------------------------------------------------------------------

/** Monday of this week in Vietnam (UTC+7), as the app's weekKey writes it. */
function weekKeyNow() {
  const d = new Date(Date.now() + 7 * 3600_000)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

// shortcut: scans every account's JSON, fine for thousands of accounts; keep a score column past that.
social.get('/leaderboard', requireUser, async (c) => {
  const { kind, period, game } = c.req.query()
  let value: string
  let binds: string[] = []
  if (kind === 'game') {
    if (!GAME.test(game ?? '')) return c.json({ error: 'invalid_game' }, 400)
    value = `json_extract(data, '$.g.' || ?)`
    binds = [game]
  } else if (period === 'all') {
    value = `json_extract(data, '$.x')`
  } else {
    value = `CASE WHEN json_extract(data, '$.w[0]') = ? THEN json_extract(data, '$.w[1]') END`
    binds = [weekKeyNow()]
  }
  const { results } = await c.env.DB.prepare(
    `SELECT id AS user_id, name AS display_name, avatar, ${value} AS value FROM accounts
     WHERE data IS NOT NULL AND ${value} > 0 ORDER BY value DESC, name LIMIT 50`,
  )
    .bind(...binds, ...binds)
    .all<{ user_id: string; display_name: string; avatar: string; value: number }>()
  let rank = 0
  let last = -1
  return c.json(
    results.map((r, i) => {
      if (r.value !== last) rank = i + 1
      last = r.value
      return { ...r, rank }
    }),
  )
})

// ---- community questions ------------------------------------------------------------------------

const FILTERS: Record<string, string> = {
  new: '1',
  todo: 'q.account_id != ?1 AND a.choice IS NULL',
  wrong: 'a.choice IS NOT NULL AND a.choice != q.correct',
  retry: 'a.choice IS NOT NULL AND a.choice != q.correct AND a.fixed = 0',
  mine: 'q.account_id = ?1',
}

social.get('/questions/ids', requireUser, async (c) => {
  const { lang = '', filter = 'new' } = c.req.query()
  if (!LANGS.has(lang) || !FILTERS[filter]) return c.json({ error: 'invalid_query' }, 400)
  const { results } = await c.env.DB.prepare(
    `SELECT q.id FROM questions q LEFT JOIN answers a ON a.question_id = q.id AND a.account_id = ?1
     WHERE q.lang = ?2 AND ${FILTERS[filter]} ORDER BY q.id DESC`,
  )
    .bind(c.get('user').id, lang)
    .all<{ id: number }>()
  return c.json(results.map((r) => r.id))
})

type QuestionRow = {
  id: number
  lang: string
  body: string
  options: string
  correct: number
  explanation: string | null
  created_at: number
  account_id: string
  author_name: string
  author_avatar: string
  my_choice: number | null
  fixed: number | null
}

/** The reveal of a question: the right answer, the explanation and how many picked each option. */
async function reveal(db: D1Database, q: Pick<QuestionRow, 'id' | 'correct' | 'explanation' | 'options'>) {
  const { results } = await db
    .prepare('SELECT choice, COUNT(*) AS n FROM answers WHERE question_id = ? GROUP BY choice')
    .bind(q.id)
    .all<{ choice: number; n: number }>()
  const counts = (JSON.parse(q.options) as string[]).map(() => 0)
  for (const r of results) if (r.choice < counts.length) counts[r.choice] = r.n
  return { correct: q.correct, explanation: q.explanation, counts }
}

social.get('/questions', requireUser, async (c) => {
  const ids = (c.req.query('ids') ?? '')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 50)
  if (!ids.length) return c.json([])
  const me = c.get('user').id
  const { results } = await c.env.DB.prepare(
    `SELECT q.*, u.name AS author_name, u.avatar AS author_avatar, a.choice AS my_choice, a.fixed
     FROM questions q JOIN accounts u ON u.id = q.account_id
     LEFT JOIN answers a ON a.question_id = q.id AND a.account_id = ?1
     WHERE q.id IN (${ids.map((_, i) => `?${i + 2}`).join(',')})`,
  )
    .bind(me, ...ids)
    .all<QuestionRow>()
  return c.json(
    await Promise.all(
      results.map(async (q) => {
        const mine = q.account_id === me
        const shown = mine || q.my_choice !== null
        const { n } = (await c.env.DB.prepare('SELECT COUNT(*) AS n FROM answers WHERE question_id = ?').bind(q.id).first<{ n: number }>())!
        return {
          id: q.id,
          lang: q.lang,
          body: q.body,
          options: JSON.parse(q.options),
          created_at: new Date(q.created_at).toISOString(),
          author_name: q.author_name,
          author_avatar: q.author_avatar,
          mine,
          answered: n,
          my_choice: q.my_choice,
          fixed: q.fixed === 1,
          ...(shown ? await reveal(c.env.DB, q) : { correct: null, explanation: null, counts: null }),
        }
      }),
    ),
  )
})

social.post('/questions', requireUser, async (c) => {
  const b = await body(c)
  const me = c.get('user').id
  const options = Array.isArray(b.options) ? b.options.map((o) => str(o, 1, 120)) : []
  const text = str(b.body, 5, 500)
  const explanation = b.explanation ? str(b.explanation, 1, 500) : null
  const lang = String(b.lang)
  if (
    !LANGS.has(lang) || !text || options.length < 2 || options.length > 4 || options.includes(null) ||
    new Set(options.map((o) => o!.toLowerCase())).size !== options.length ||
    !Number.isInteger(b.correct) || (b.correct as number) < 0 || (b.correct as number) >= options.length ||
    (b.explanation && !explanation)
  )
    return c.json({ error: 'invalid_question' }, 400)
  const today = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM questions WHERE account_id = ? AND created_at > ?')
    .bind(me, Date.now() - DAY)
    .first<{ n: number }>()
  if (today!.n >= DAILY_POSTS) return c.json({ error: 'too_many_questions' }, 429)
  const row = await c.env.DB.prepare(
    'INSERT INTO questions (lang, account_id, body, options, correct, explanation, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id',
  )
    .bind(lang, me, text, JSON.stringify(options), b.correct, explanation, Date.now())
    .first<{ id: number }>()
  return c.json({ id: row!.id })
})

async function answer(c: import('hono').Context<Env>, retry: boolean) {
  const id = Number(c.req.param('id'))
  const choice = (await body(c)).choice
  const me = c.get('user').id
  const q = await c.env.DB.prepare('SELECT id, options, correct, explanation, account_id FROM questions WHERE id = ?')
    .bind(id)
    .first<QuestionRow>()
  if (!q) return c.json({ error: 'question_not_found' }, 404)
  const size = (JSON.parse(q.options) as string[]).length
  if (!Number.isInteger(choice) || (choice as number) < 0 || (choice as number) >= size)
    return c.json({ error: 'invalid_choice' }, 400)
  const prev = await c.env.DB.prepare('SELECT choice FROM answers WHERE question_id = ? AND account_id = ?')
    .bind(id, me)
    .first<{ choice: number }>()
  if (retry) {
    if (!prev) return c.json({ error: 'not_answered' }, 400)
    if (choice === q.correct)
      await c.env.DB.prepare('UPDATE answers SET fixed = 1 WHERE question_id = ? AND account_id = ?').bind(id, me).run()
  } else if (!prev) {
    await c.env.DB.prepare('INSERT OR IGNORE INTO answers (question_id, account_id, choice, fixed) VALUES (?, ?, ?, 0)')
      .bind(id, me, choice)
      .run()
  }
  return c.json(await reveal(c.env.DB, q))
}
social.post('/questions/:id/answer', requireUser, (c) => answer(c, false))
social.post('/questions/:id/retry', requireUser, (c) => answer(c, true))

social.delete('/questions/:id', requireUser, async (c) => {
  await c.env.DB.prepare('DELETE FROM questions WHERE id = ? AND account_id = ?')
    .bind(Number(c.req.param('id')), c.get('user').id)
    .run()
  return c.json({ ok: true })
})

// ---- rooms --------------------------------------------------------------------------------------

social.get('/rooms/:code', requireUser, async (c) => {
  const code = c.req.param('code')
  if (!/^\d{6}$/.test(code)) return c.json({ error: 'invalid_room' }, 400)
  return await c.env.ROOM.get(c.env.ROOM.idFromName(code)).fetch(c.req.raw)
})
