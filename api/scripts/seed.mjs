// Turns the app's content (../public) into SQL files for D1: api/.seed/data-NNN.sql.
//
//   npm run seed                 write the SQL files
//   npm run db:local             write them and load them into the local D1 (wrangler dev)
//   node scripts/apply.mjs --remote   load them into the Cloudflare D1 database
//
// D1 limits: a statement may be at most 100 KB, so large documents are stored in parts; files are
// split at ~4 MB so each `wrangler d1 execute` stays small.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildUnits, hashSql, versionSql } from './content.mjs'

const OUT = join(import.meta.dirname, '..', '.seed')
const FILE_BYTES = 4_000_000

const units = buildUnits()
const statements = [...units.flatMap((u) => [...u.inserts, hashSql(u)]), versionSql()]
const deckCount = units.filter((u) => u.key.startsWith('deck:')).length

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
  `${statements.length} statements (largest ${Math.round(largest / 1024)} KB) in ${file - 1} files · ${deckCount} decks, ${units.length} units → ${OUT}`,
)
