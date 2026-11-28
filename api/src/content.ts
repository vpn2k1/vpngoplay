// Reads the content tables (schema.sql) back into the JSON the apps use. Bodies are stored as JSON
// text, so most responses are assembled from strings without parsing them.

/** A document stored in parts (docs table); null when there is no such document. */
export async function readDoc(db: D1Database, key: string): Promise<string | null> {
  const { results } = await db
    .prepare('SELECT body FROM docs WHERE key = ? ORDER BY part')
    .bind(key)
    .all<{ body: string }>()
  return results.length ? results.map((r) => r.body).join('') : null
}

/** A deck with its words and sentences, as public/decks/<id>.json; null when unknown. */
export async function readDeck(db: D1Database, id: string): Promise<string | null> {
  const [deck, words, sentences] = await db.batch<{ body: string; summary?: string }>([
    db.prepare('SELECT summary FROM decks WHERE id = ?').bind(id),
    db.prepare('SELECT body FROM words WHERE deck_id = ? ORDER BY pos').bind(id),
    db.prepare('SELECT body FROM sentences WHERE deck_id = ? ORDER BY pos').bind(id),
  ])
  const summary = deck.results[0]?.summary
  if (!summary) return null
  const list = (rows: { body: string }[]) => `[${rows.map((r) => r.body).join(',')}]`
  // the summary is a JSON object: append the two lists before its closing brace
  return `${summary.slice(0, -1)},"words":${list(words.results)},"sentences":${list(sentences.results)}}`
}

/** The topic-deck catalog, as public/decks/index.json. */
export async function readCatalog(db: D1Database): Promise<string> {
  const { results } = await db
    .prepare('SELECT summary, word_count, sentence_count FROM decks WHERE catalog_pos IS NOT NULL ORDER BY catalog_pos')
    .all<{ summary: string; word_count: number; sentence_count: number }>()
  const items = results.map(
    (r) => `${r.summary.slice(0, -1)},"wordCount":${r.word_count},"sentenceCount":${r.sentence_count}}`,
  )
  return `[${items.join(',')}]`
}

/** Part of speech and forms of one word; null when unknown. */
export async function readWordInfo(db: D1Database, lang: string, term: string): Promise<string | null> {
  const row = await db
    .prepare('SELECT body FROM word_info WHERE lang = ? AND term = ?')
    .bind(lang, term)
    .first<{ body: string }>()
  return row?.body ?? null
}

export interface SearchHit {
  deckId: string
  word: unknown
}

/**
 * Words whose term starts with `q`, then words whose Vietnamese meaning contains it. The meaning
 * match reads every word of the language (no index for "contains"), so results are capped.
 */
export async function searchWords(db: D1Database, lang: string, q: string, limit: number): Promise<SearchHit[]> {
  const like = q.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')
  const { results } = await db
    .prepare(
      `SELECT deck_id, body, CASE WHEN term = ?2 THEN 0 WHEN term LIKE ?3 ESCAPE '\\' THEN 1 ELSE 2 END AS rank
       FROM words
       WHERE lang = ?1 AND (term LIKE ?3 ESCAPE '\\' OR meaning LIKE ?4 ESCAPE '\\')
       ORDER BY rank, length(term)
       LIMIT ?5`,
    )
    .bind(lang, q, `${like}%`, `%${like}%`, limit)
    .all<{ deck_id: string; body: string }>()
  return results.map((r) => ({ deckId: r.deck_id, word: JSON.parse(r.body) }))
}

export async function readVersion(db: D1Database): Promise<string> {
  const row = await db.prepare("SELECT value FROM meta WHERE key = 'version'").first<{ value: string }>()
  return row?.value ?? 'none'
}
