// Shared by seed.mjs (full load) and sync.mjs (incremental): turns ../public into "units", the
// smallest pieces that can be rewritten on their own. A unit is a deck with its words and
// sentences, a document, or a bucket of word_info terms. Each unit has the SQL that inserts it and
// a hash of that SQL, so a changed unit is exactly a unit whose hash differs from the stored one.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..', 'public')
const PART_BYTES = 60_000
export const WORD_INFO_BUCKETS = 32

const read = (path) => readFileSync(join(ROOT, path), 'utf8')
const json = (path) => JSON.parse(read(path))
const sql = (value) =>
  value === null || value === undefined
    ? 'NULL'
    : typeof value === 'number'
      ? String(value)
      : `'${String(value).replaceAll("'", "''")}'`
const insert = (table, row) =>
  `INSERT INTO ${table} (${Object.keys(row).join(', ')}) VALUES (${Object.values(row).map(sql).join(', ')});`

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

/** SQL that removes a unit (by key) from its tables; also works for units that no longer exist. */
export function deleteSql(key) {
  const [kind, a, b] = [key.slice(0, key.indexOf(':')), ...key.slice(key.indexOf(':') + 1).split('|')]
  const id = sql(a)
  if (kind === 'deck')
    return [`DELETE FROM words WHERE deck_id = ${id};`, `DELETE FROM sentences WHERE deck_id = ${id};`, `DELETE FROM decks WHERE id = ${id};`]
  if (kind === 'doc') return [`DELETE FROM docs WHERE key = ${id};`]
  if (kind === 'wi') return [`DELETE FROM word_info WHERE lang = ${id} AND unicode(term) % ${WORD_INFO_BUCKETS} = ${Number(b)};`]
  throw new Error(`unknown unit key ${key}`)
}

/** All units of ../public: [{ key, hash, inserts: [sql] }]. */
export function buildUnits() {
  const units = []
  const add = (key, inserts) =>
    units.push({ key, inserts, hash: createHash('sha1').update(key).update(inserts.join('\n')).digest('hex') })
  const doc = (key, path) => add(`doc:${key}`, parts(read(path)).map((body, part) => insert('docs', { key, part, body })))

  const catalog = json('decks/index.json').map((d) => d.id)
  for (const file of readdirSync(join(ROOT, 'decks')).sort()) {
    if (!file.endsWith('.json') || file === 'index.json') continue
    const deck = json(`decks/${file}`)
    const { words, sentences, ...summary } = deck
    const pos = catalog.indexOf(deck.id)
    add(`deck:${deck.id}`, [
      insert('decks', {
        id: deck.id,
        lang: deck.lang,
        course: deck.course ?? null,
        catalog_pos: pos >= 0 ? pos : null,
        word_count: words.length,
        sentence_count: sentences.length,
        summary: JSON.stringify(summary),
      }),
      ...words.map((w, i) =>
        insert('words', { deck_id: deck.id, pos: i, lang: deck.lang, term: w.term, meaning: w.meaning, body: JSON.stringify(w) }),
      ),
      ...sentences.map((s, i) => insert('sentences', { deck_id: deck.id, pos: i, body: JSON.stringify(s) })),
    ])
  }

  // word info: one row per term, grouped by the first character's code point so SQL can delete a group
  for (const lang of ['en', 'ja', 'zh']) {
    const path = `words/${lang}.json`
    if (!existsSync(join(ROOT, path))) continue
    const buckets = new Map()
    for (const [term, info] of Object.entries(json(path).words)) {
      const n = term.codePointAt(0) % WORD_INFO_BUCKETS
      if (!buckets.has(n)) buckets.set(n, [])
      buckets.get(n).push(insert('word_info', { lang, term, body: JSON.stringify(info) }))
    }
    for (const n of [...buckets.keys()].sort((x, y) => x - y)) add(`wi:${lang}|${n}`, buckets.get(n))
    doc(`word-info/${lang}`, path)
  }

  for (const dir of ['courses', 'grammar', 'sentences', 'talk']) {
    if (!existsSync(join(ROOT, dir))) continue
    for (const file of readdirSync(join(ROOT, dir)).sort())
      if (file.endsWith('.json')) doc(`${dir}/${file.replace(/\.json$/, '')}`, `${dir}/${file}`)
  }
  doc('videos', 'docs/tiktok.json')
  return units
}

export const hashSql = (u) => `INSERT OR REPLACE INTO hashes (key, hash) VALUES (${sql(u.key)}, '${u.hash}');`
export const versionSql = () => `INSERT OR REPLACE INTO meta (key, value) VALUES ('version', ${sql(new Date().toISOString())});`

/** Groups statement lists (a unit is never split) into files of at most `limit` bytes. */
export function batches(groups, limit) {
  const files = []
  let cur = []
  let size = 0
  for (const g of groups) {
    const bytes = g.reduce((n, s) => n + Buffer.byteLength(s) + 1, 0)
    if (cur.length && size + bytes > limit) (files.push(cur), (cur = []), (size = 0))
    cur.push(...g)
    size += bytes
  }
  if (cur.length) files.push(cur)
  return files
}
