// Incremental sync of ../public into D1: rewrites only the units (deck, doc, word_info bucket)
// whose content hash differs from the `hashes` table, and deletes units that no longer exist.
// Unlike a full seed it never drops tables, so the live API keeps serving while it runs.
//
//   node scripts/sync.mjs --local|--remote [--dry-run] [--adopt]
//
// A DB that is already filled but has no hashes (loaded before this existed) is refused. If it
// matches public/ (`npm run compare -- --api <url>` says so), `--adopt` records the hashes without
// touching the content; otherwise run the full seed once (`npm run seed && node scripts/apply.mjs`).
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { batches, buildUnits, deleteSql, hashSql, versionSql } from './content.mjs'

const target = process.argv.includes('--remote') ? '--remote' : '--local'
const dry = process.argv.includes('--dry-run')
const adopt = process.argv.includes('--adopt')
const FILE_BYTES = 4_000_000
const HASHES_DDL = 'CREATE TABLE IF NOT EXISTS hashes (key TEXT PRIMARY KEY, hash TEXT NOT NULL);'
const cwd = join(import.meta.dirname, '..')

// Remote --file runs print progress lines before the JSON, so parse from the line that starts it.
const wrangler = (...args) => {
  const out = execFileSync('npx', ['wrangler', 'd1', 'execute', 'vpngoplay', target, '--yes', '--json', ...args], {
    cwd,
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
  }).toString()
  return JSON.parse(out.slice(out.search(/^\[/m)))
}
const query = (command) => wrangler('--command', command)[0].results

// --- what is in the database ------------------------------------------------------------------
const tables = new Set(query("SELECT name FROM sqlite_master WHERE type = 'table'").map((r) => r.name))
const stored = new Map()
let bootstrap = false
if (!tables.has('decks')) bootstrap = true // empty database: needs the schema first
else {
  if (tables.has('hashes')) query('SELECT key, hash FROM hashes').forEach((r) => stored.set(r.key, r.hash))
  if (!stored.size && !adopt && query('SELECT COUNT(*) AS n FROM decks')[0].n > 0) {
    console.error('Database has content but no hashes. Check it with `npm run compare`, then run with --adopt, or run the full seed once.')
    process.exit(1)
  }
}

// --- diff -------------------------------------------------------------------------------------
const units = buildUnits()
if (adopt) {
  if (dry) (console.log(`would record ${units.length} hashes`), process.exit(0))
  const file = join(mkdtempSync(join(tmpdir(), 'vpngoplay-sync-')), 'adopt.sql')
  writeFileSync(file, [HASHES_DDL, ...units.map(hashSql)].join('\n') + '\n')
  const res = wrangler(`--file=${file}`)
  console.log(`✓ recorded ${units.length} hashes (${target.slice(2)}), rows written: ${res.reduce((n, r) => n + (r.meta?.rows_written ?? 0), 0)}`)
  process.exit(0)
}
const keys = new Set(units.map((u) => u.key))
const added = units.filter((u) => !stored.has(u.key))
const changed = units.filter((u) => stored.has(u.key) && stored.get(u.key) !== u.hash)
const removed = [...stored.keys()].filter((k) => !keys.has(k))
const inserts = [...added, ...changed].reduce((n, u) => n + u.inserts.length, 0)
console.log(`${added.length} added, ${changed.length} changed, ${removed.length} removed (of ${units.length} units); ${inserts} rows to insert`)
for (const [label, list] of [['added', added], ['changed', changed], ['removed', removed]])
  list.slice(0, 20).forEach((u) => console.log(`  ${label}: ${u.key ?? u}`))

if (!added.length && !changed.length && !removed.length) process.exit(0)
if (dry) process.exit(0)

// --- apply ------------------------------------------------------------------------------------
// The hash row is written last in each unit, so an interrupted run just redoes that unit next time.
const groups = [
  ...removed.map((k) => [...deleteSql(k), `DELETE FROM hashes WHERE key = '${k.replaceAll("'", "''")}';`]),
  ...[...changed, ...added].map((u) => [...deleteSql(u.key), ...u.inserts, hashSql(u)]),
]
groups.push([versionSql()])
const dir = mkdtempSync(join(tmpdir(), 'vpngoplay-sync-'))
const files = batches(groups, FILE_BYTES)
if (bootstrap) writeFileSync(join(dir, '000.sql'), readFileSync(join(cwd, 'schema.sql')))
else writeFileSync(join(dir, '000.sql'), HASHES_DDL)
let written = 0
;['000.sql', ...files.map((_, i) => `${String(i + 1).padStart(3, '0')}.sql`)].forEach((name, i) => {
  if (i) writeFileSync(join(dir, name), files[i - 1].join('\n') + '\n')
  const res = wrangler(`--file=${join(dir, name)}`)
  written += res.reduce((n, r) => n + (r.meta?.rows_written ?? 0), 0)
})
console.log(`✓ synced (${target.slice(2)}), rows written: ${written}`)
