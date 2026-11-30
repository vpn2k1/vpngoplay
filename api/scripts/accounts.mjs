// Creates the account and community tables (accounts.sql; safe to repeat).
//   node scripts/accounts.mjs --local | --remote
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const target = process.argv.includes('--remote') ? '--remote' : '--local'
const cwd = join(import.meta.dirname, '..')
execFileSync('npx', ['wrangler', 'd1', 'execute', 'vpngoplay', target, '--yes', `--file=${join(cwd, 'accounts.sql')}`], {
  cwd,
  stdio: 'inherit',
})
