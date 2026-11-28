// Checks that the API returns exactly what the static files hold, for every file in public/.
//
//   npm run dev                       (another terminal)
//   npm run compare [-- --api http://127.0.0.1:8787] [-- --sample 200]
import { readFileSync, readdirSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { join } from 'node:path'

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : fallback
}
const API = arg('api', 'http://127.0.0.1:8787').replace(/\/$/, '')
const SAMPLE = Number(arg('sample', 0))
const ROOT = join(import.meta.dirname, '..', '..', 'public')

/** static file → API path (the same mapping as src/lib/dataUrl.ts in the web app) */
function apiPath(file) {
  const [dir, name] = file.split('/')
  const id = name.replace(/\.json$/, '')
  if (dir === 'docs') return '/v1/videos'
  if (dir === 'words') return `/v1/word-info/${id}`
  if (id === 'index') return `/v1/${dir}`
  if (dir === 'courses' && id.endsWith('.words')) return `/v1/courses/${id.slice(0, -'.words'.length)}/words`
  return `/v1/${dir}/${id}`
}

let files = []
for (const dir of ['decks', 'courses', 'grammar', 'sentences', 'talk', 'words'])
  for (const f of readdirSync(join(ROOT, dir))) if (f.endsWith('.json')) files.push(`${dir}/${f}`)
files.push('docs/tiktok.json')
if (SAMPLE) files = files.sort(() => Math.random() - 0.5).slice(0, SAMPLE)

let ok = 0
const failed = []
let bytes = 0
const started = Date.now()
const queue = [...files]
async function worker() {
  for (let file = queue.shift(); file; file = queue.shift()) {
    const res = await fetch(API + apiPath(file))
    const text = await res.text()
    bytes += text.length
    const expected = JSON.parse(readFileSync(join(ROOT, file), 'utf8'))
    if (res.ok && isDeepStrictEqual(JSON.parse(text), expected)) ok++
    else failed.push(`${file} → ${apiPath(file)} (${res.status})`)
  }
}
await Promise.all(Array.from({ length: 8 }, worker))
const seconds = (Date.now() - started) / 1000
console.log(`${ok}/${files.length} identical · ${(bytes / 1048576).toFixed(1)} MB in ${seconds.toFixed(1)} s`)
if (failed.length) {
  console.log(failed.slice(0, 20).join('\n'))
  process.exit(1)
}
