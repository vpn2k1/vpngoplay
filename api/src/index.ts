// VpngoPlay API: the content the web and mobile apps read (decks, courses, grammar, sentences,
// conversations, word info, videos), served from D1. Responses have the same shape as the static
// files in public/, so an app can switch between the two (web: VITE_API_URL).
//
//   GET /v1/decks                    topic-deck catalog          (public/decks/index.json)
//   GET /v1/decks/:id                a deck or course lesson     (public/decks/<id>.json)
//   GET /v1/courses                  courses                     (public/courses/index.json)
//   GET /v1/courses/:id              a course                    (public/courses/<id>.json)
//   GET /v1/courses/:id/words        all words of a course       (public/courses/<id>.words.json)
//   GET /v1/grammar[/:id]            grammar topics              (public/grammar/…)
//   GET /v1/sentences[/:id]          sentence packs              (public/sentences/…)
//   GET /v1/talk[/:id]               conversations               (public/talk/…)
//   GET /v1/word-info/:lang[/:term]  part of speech and forms    (public/words/<lang>.json)
//   GET /v1/videos                   TikTok videos               (public/docs/tiktok.json)
//   GET /v1/search?lang=en&q=…       words by term or meaning (new: needs a database)
import { Hono, type Context } from 'hono'
import { cors } from 'hono/cors'
import { social } from './social'
import { readCatalog, readDeck, readDoc, readVersion, readWordInfo, searchWords } from './content'

type Env = { Bindings: { DB: D1Database } }

const LANGS = new Set(['en', 'ja', 'zh'])
/** Browsers and the CDN may keep content this long; a new seed changes the cache key at once. */
const CACHE_CONTROL = 'public, max-age=300, s-maxage=86400'
const ID = /^[a-z0-9][a-z0-9-]{0,80}$/

const app = new Hono<Env>()

app.get('/', (c) => c.json({ name: 'vpngoplay-api', version: 1, docs: 'GET /v1/…, see src/index.ts' }))

const v1 = new Hono<Env>()

// Content is public and read-only, so any site or app may read it.
v1.use('*', cors({ origin: '*', allowMethods: ['GET', 'OPTIONS'] }))

// Edge cache: a hit doesn't touch D1 at all. The seed version is part of the key.
let version: string | null = null
v1.use('*', async (c, next) => {
  if (c.req.method !== 'GET') return next()
  version ??= await readVersion(c.env.DB)
  const url = new URL(c.req.url)
  url.searchParams.set('__v', version)
  const key = new Request(url.toString())
  const cache = (caches as unknown as { default: Cache }).default
  const hit = await cache.match(key)
  if (hit) return new Response(hit.body, hit)
  await next()
  if (c.res.status === 200) {
    c.res.headers.set('Cache-Control', CACHE_CONTROL)
    c.executionCtx.waitUntil(cache.put(key, c.res.clone()))
  }
})

const json = (c: Context, body: string | null) =>
  body === null
    ? c.json({ error: 'not found' }, 404)
    : c.body(body, 200, { 'Content-Type': 'application/json; charset=utf-8' })

const docRoute = (c: Context<Env>, key: string) => readDoc(c.env.DB, key).then((body) => json(c, body))

v1.get('/decks', async (c) => json(c, await readCatalog(c.env.DB)))
v1.get('/decks/:id', async (c) => {
  const id = c.req.param('id')
  return ID.test(id) ? json(c, await readDeck(c.env.DB, id)) : json(c, null)
})

v1.get('/courses', (c) => docRoute(c, 'courses/index'))
v1.get('/courses/:id', (c) =>
  ID.test(c.req.param('id')) ? docRoute(c, `courses/${c.req.param('id')}`) : json(c, null),
)
v1.get('/courses/:id/words', (c) =>
  ID.test(c.req.param('id')) ? docRoute(c, `courses/${c.req.param('id')}.words`) : json(c, null),
)

for (const section of ['grammar', 'sentences', 'talk'] as const) {
  v1.get(`/${section}`, (c) => docRoute(c, `${section}/index`))
  v1.get(`/${section}/:id`, (c) =>
    ID.test(c.req.param('id')) ? docRoute(c, `${section}/${c.req.param('id')}`) : json(c, null),
  )
}

v1.get('/word-info/:lang', (c) =>
  LANGS.has(c.req.param('lang')) ? docRoute(c, `word-info/${c.req.param('lang')}`) : json(c, null),
)
v1.get('/word-info/:lang/:term', async (c) => {
  const { lang, term } = c.req.param()
  return LANGS.has(lang) ? json(c, await readWordInfo(c.env.DB, lang, decodeURIComponent(term))) : json(c, null)
})

v1.get('/videos', (c) => docRoute(c, 'videos'))

v1.get('/search', async (c) => {
  const lang = c.req.query('lang') ?? ''
  const q = (c.req.query('q') ?? '').trim()
  const limit = Math.min(50, Math.max(1, Number(c.req.query('limit')) || 20))
  if (!LANGS.has(lang) || !q || q.length > 50)
    return c.json({ error: 'lang (en|ja|zh) and q (1–50 chars) are required' }, 400)
  return c.json({ lang, q, results: await searchWords(c.env.DB, lang, q, limit) })
})

v1.notFound((c) => c.json({ error: 'not found' }, 404))

// Per-user routes first: they answer on their own and never reach the content cache below.
app.route('/v1', social)
app.route('/v1', v1)
app.notFound((c) => c.json({ error: 'not found' }, 404))
app.onError((err, c) => {
  console.error(err)
  return c.json({ error: 'server error' }, 500)
})

export { Room } from './room'
export default app
