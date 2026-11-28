// Loads api/.seed/*.sql (npm run seed) into D1, in order: schema first, then the data files.
//
//   node scripts/apply.mjs --local    the local database used by `wrangler dev`
//   node scripts/apply.mjs --remote   the Cloudflare database in wrangler.jsonc
import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

const target = process.argv.includes('--remote') ? '--remote' : '--local'
const dir = join(import.meta.dirname, '..', '.seed')
const files = readdirSync(dir)
  .filter((f) => f.startsWith('data-') && f.endsWith('.sql'))
  .sort()

const run = (file) =>
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'vpngoplay', target, '--yes', `--file=${join(dir, file)}`], {
    cwd: join(import.meta.dirname, '..'),
    stdio: ['ignore', 'ignore', 'inherit'],
  })

if (!process.argv.includes('--data-only')) run('schema.sql')
files.forEach((file, i) => {
  process.stdout.write(`\r${target.slice(2)}: ${i + 1}/${files.length} ${file}`)
  run(file)
})
console.log(`\n✓ ${files.length} data files loaded (${target.slice(2)})`)
