// Where the app loads its content from: the static files in public/ (default), or the same content
// from the API in api/ when VITE_API_URL is set (e.g. http://127.0.0.1:8787 with `npm run dev` there).
// Both return the same JSON, so nothing else changes.

export const API = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || ''

/** "/decks/en-basic-001.json" → its API route ("/v1/decks/en-basic-001"); keep in sync with api/src/index.ts. */
export function apiPath(file: string) {
  const [, dir, name = ''] = file.split('/')
  const id = name.replace(/\.json$/, '')
  if (dir === 'docs') return '/v1/videos'
  if (dir === 'words') return `/v1/word-info/${id}`
  if (id === 'index') return `/v1/${dir}`
  if (dir === 'courses' && id.endsWith('.words')) return `/v1/courses/${id.slice(0, -'.words'.length)}/words`
  return `/v1/${dir}/${id}`
}

/** The URL to fetch a content file from. */
export const dataUrl = (file: string, api = API) => (api ? api + apiPath(file) : file)
