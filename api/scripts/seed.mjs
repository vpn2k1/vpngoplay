// Turns the app's content (../public) into SQL files for D1: api/.seed/data-NNN.sql.
//
//   npm run seed                 write the SQL files
//   npm run db:local             write them and load them into the local D1 (wrangler dev)
//   node scripts/apply.mjs --remote   load them into the Cloudflare D1 database
//
// D1 limits: a statement may be at most 100 KB, so large documents are stored in parts; files are
// split at ~4 MB so each `wrangler d1 execute` stays small.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..', 'public')
const OUT = join(import.meta.dirname, '..', '.seed')
const PART_BYTES = 60_000
const FILE_BYTES = 4_000_000

const read = (path) => readFileSync(join(ROOT, path), 'utf8')
const json = (path) => JSON.parse(read(path))
const sql = (value) =>
  value === null || value === undefined
    ? 'NULL'
    : typeof value === 'number'
      ? String(value)
      : `'${String(value).replaceAll("'", "''")}'`

const statements = []
const insert = (table, row) =>
  statements.push(
    `INSERT INTO ${table} (${Object.keys(row).join(', ')}) VALUES (${Object.values(row).map(sql).join(', ')});`,
  )

/** Cuts a text into parts of at most PART_BYTES (UTF-8), never inside a character. */
function parts(text) {
  const out = []
  let current = ''
  let bytes = 0
  for (const ch of text) {
    const size = Buffer.byteLength(ch)
    if (bytes + size > PART_BYTES) {
      out.push(current)
      current = ''
      bytes = 0
    }
    current += ch
    bytes += size
  }
  if (current || !out.length) out.push(current)
  return out
}

function doc(key, path) {
  parts(read(path)).forEach((body, part) => insert('docs', { key, part, body }))
}

// --- decks ------------------------------------------------------------------------------------
const catalog = json('decks/index.json').map((d) => d.id)
let deckCount = 0
let wordCount = 0
for (const file of readdirSync(join(ROOT, 'decks')).sort()) {
  if (!file.endsWith('.json') || file === 'index.json') continue
  const deck = json(`decks/${file}`)
  const { words, sentences, ...summary } = deck
  const pos = catalog.indexOf(deck.id)
  insert('decks', {
    id: deck.id,
    lang: deck.lang,
    course: deck.course ?? null,
    catalog_pos: pos >= 0 ? pos : null,
    word_count: words.length,
    sentence_count: sentences.length,
    summary: JSON.stringify(summary),
  })
  words.forEach((w, i) =>
    insert('words', {
      deck_id: deck.id,
      pos: i,
      lang: deck.lang,
      term: w.term,
      meaning: w.meaning,
      body: JSON.stringify(w),
    }),
  )
  sentences.forEach((s, i) => insert('sentences', { deck_id: deck.id, pos: i, body: JSON.stringify(s) }))
  deckCount++
  wordCount += words.length
}

// --- word info: one row per term, and the whole file for the web app ---------------------------
for (const lang of ['en', 'ja', 'zh']) {
  const path = `words/${lang}.json`
  if (!existsSync(join(ROOT, path))) continue
  for (const [term, info] of Object.entries(json(path).words))
    insert('word_info', { lang, term, body: JSON.stringify(info) })
  doc(`word-info/${lang}`, path)
}

// --- documents served whole -------------------------------------------------------------------
for (const dir of ['courses', 'grammar', 'sentences', 'talk']) {
  if (!existsSync(join(ROOT, dir))) continue
  for (const file of readdirSync(join(ROOT, dir)).sort()) {
    if (!file.endsWith('.json')) continue
    doc(`${dir}/${file.replace(/\.json$/, '')}`, `${dir}/${file}`)
  }
}
doc('videos', 'docs/tiktok.json')
insert('meta', { key: 'version', value: new Date().toISOString() })

// --- write ------------------------------------------------------------------------------------
rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
writeFileSync(join(OUT, 'schema.sql'), readFileSync(join(import.meta.dirname, '..', 'schema.sql')))
let file = 1
let chunk = []
let size = 0
const flush = () => {
  if (!chunk.length) return
  writeFileSync(join(OUT, `data-${String(file++).padStart(3, '0')}.sql`), chunk.join('\n') + '\n')
  chunk = []
  size = 0
}
let largest = 0
for (const s of statements) {
  const bytes = Buffer.byteLength(s)
  largest = Math.max(largest, bytes)
  if (size + bytes > FILE_BYTES) flush()
  chunk.push(s)
  size += bytes
}
flush()
console.log(
  `${statements.length} statements (largest ${Math.round(largest / 1024)} KB) in ${file - 1} files · ${deckCount} decks, ${wordCount} words → ${OUT}`,
)
