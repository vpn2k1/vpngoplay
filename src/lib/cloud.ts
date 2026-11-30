// Accounts, cloud progress and leaderboards, through the API in api/ (Cloudflare Worker + D1). Optional:
// without VITE_API_URL the app keeps progress on this device only. Routes: api/src/social.ts.
import { create } from 'zustand'
import { API } from './dataUrl'
import type { SrsCard } from './srs'
import { useProgress, type Profile, type SavedWord } from './store'
import type { Lang } from './types'

/** Whether accounts are available (the API is configured). */
export const cloudEnabled = !!API

/** The part of the progress store that follows the learner across devices (settings stay per device). */
export interface ProgressSnapshot {
  profile: Profile | null
  xp: number
  streak: { count: number; lastDay: string | null }
  today: { day: string; xp: number }
  week: { day: string; xp: number }
  srs: Record<string, SrsCard>
  bestScores: Record<string, number>
  saved: Record<string, SavedWord>
}

export function snapshotOf(s: ProgressSnapshot): ProgressSnapshot {
  return {
    profile: s.profile,
    xp: s.xp,
    streak: s.streak,
    today: s.today,
    week: s.week,
    srs: s.srs,
    bestScores: s.bestScores,
    saved: s.saved,
  }
}

/** A card reviewed further along wins; with equal repetitions, the one due later (reviewed more recently). */
const newerCard = (a: SrsCard, b: SrsCard) => (a.reps !== b.reps ? (a.reps > b.reps ? a : b) : a.due >= b.due ? a : b)

/** The more recent of two running XP totals (today's, this week's); for the same period, the larger one. */
function newerTotal(local: { day: string; xp: number }, remote: { day: string; xp: number } | undefined) {
  if (!remote || local.day > remote.day) return local
  return remote.day === local.day ? { day: remote.day, xp: Math.max(remote.xp, local.xp) } : remote
}

/**
 * Combines this device's progress with the account's: nothing learned on either side is lost.
 * Totals take the larger value (XP is earned on one device at a time, so adding would double count).
 */
export function mergeProgress(local: ProgressSnapshot, remote: Partial<ProgressSnapshot> | null): ProgressSnapshot {
  if (!remote) return local
  const srs = { ...(remote.srs ?? {}) }
  for (const [k, card] of Object.entries(local.srs)) srs[k] = srs[k] ? newerCard(card, srs[k]) : card
  const bestScores = { ...(remote.bestScores ?? {}) }
  for (const [k, score] of Object.entries(local.bestScores)) bestScores[k] = Math.max(score, bestScores[k] ?? 0)
  const saved = { ...(remote.saved ?? {}) }
  for (const [k, word] of Object.entries(local.saved))
    saved[k] = saved[k] && saved[k].savedAt < word.savedAt ? saved[k] : word
  const rs = remote.streak
  const streak =
    !rs?.lastDay || (local.streak.lastDay && local.streak.lastDay > rs.lastDay)
      ? local.streak
      : rs.lastDay === local.streak.lastDay
        ? { lastDay: rs.lastDay, count: Math.max(rs.count, local.streak.count) }
        : rs
  return {
    profile: local.profile ?? remote.profile ?? null,
    xp: Math.max(local.xp, remote.xp ?? 0),
    streak,
    today: newerTotal(local.today, remote.today),
    week: newerTotal(local.week, remote.week),
    srs,
    bestScores,
    saved,
  }
}

/** Arcade game of a best-score key ("shooter:en-kids-animals:meaning" → "shooter"); null for other records. */
export function gameOfScoreKey(scoreKey: string, games: readonly string[]) {
  const game = scoreKey.split(':')[0]
  return games.includes(game) ? game : null
}

/** Best score per game across word sets and modes, for the game leaderboards. */
export function bestPerGame(bestScores: Record<string, number>, games: readonly string[]) {
  const best: Record<string, number> = {}
  for (const [k, score] of Object.entries(bestScores)) {
    const game = gameOfScoreKey(k, games)
    if (game) best[game] = Math.max(best[game] ?? 0, score)
  }
  return best
}

// ---------------------------------------------------------------------------
// Stored format

/**
 * The account's data as stored in the database (accounts.data in D1): one JSON document per account, with
 * one-letter keys, arrays instead of objects, flashcards grouped by deck and times in minutes, so it
 * is about a third of the size of the progress kept on the device.
 */
export interface PackedProgress {
  /** Format version */
  v: 1
  /** Learner profile (name, languages, track, daily goal) */
  p: Profile | null
  /** Total XP */
  x: number
  /** Streak: [days, last day studied] */
  s: [number, string | null]
  /** XP today: [day, xp] */
  t: [string, number]
  /** XP this week: [Monday, xp] */
  w: [string, number]
  /** Flashcards by deck: { deckId: { wordId: [ease, interval (days), repetitions, due (epoch minute)] } } */
  c: Record<string, Record<string, [number, number, number, number]>>
  /** Best scores by record key ("shooter:en-kids-animals:meaning") */
  b: Record<string, number>
  /** Best score per arcade game, read by the game leaderboards */
  g: Record<string, number>
  /** Word book: { key: [language, word, saved at (epoch minute)] } */
  k: Record<string, [Lang, SavedWord['word'], number]>
}

const MINUTE = 60_000

/** "deckId:wordId" → ["deckId", "wordId"] (word ids may contain ":"; a key without one has no deck). */
function splitKey(key: string): [string, string] {
  const i = key.indexOf(':')
  return i > 0 ? [key.slice(0, i), key.slice(i + 1)] : ['', key]
}

export function packProgress(s: ProgressSnapshot, games: readonly string[]): PackedProgress {
  const c: PackedProgress['c'] = {}
  for (const [key, card] of Object.entries(s.srs)) {
    const [deck, word] = splitKey(key)
    ;(c[deck] ??= {})[word] = [
      Math.round(card.ease * 100) / 100,
      card.interval,
      card.reps,
      Math.round(card.due / MINUTE),
    ]
  }
  const k: PackedProgress['k'] = {}
  for (const w of Object.values(s.saved)) k[w.key] = [w.lang, w.word, Math.round(w.savedAt / MINUTE)]
  return {
    v: 1,
    p: s.profile,
    x: s.xp,
    s: [s.streak.count, s.streak.lastDay],
    t: [s.today.day, s.today.xp],
    w: [s.week.day, s.week.xp],
    c,
    b: s.bestScores,
    g: bestPerGame(s.bestScores, games),
    k,
  }
}

/** The progress in a stored document; null when the account has none yet (only a name). */
export function unpackProgress(d: Partial<PackedProgress> | null | undefined): Partial<ProgressSnapshot> | null {
  if (d?.v !== 1) return null
  const srs: Record<string, SrsCard> = {}
  for (const [deck, cards] of Object.entries(d.c ?? {}))
    for (const [word, [ease, interval, reps, due]] of Object.entries(cards))
      srs[deck ? `${deck}:${word}` : word] = { ease, interval, reps, due: due * MINUTE }
  const saved: Record<string, SavedWord> = {}
  for (const [key, [lang, word, savedAt]] of Object.entries(d.k ?? {}))
    saved[key] = { key, lang, word, savedAt: savedAt * MINUTE }
  return {
    profile: d.p ?? null,
    xp: d.x ?? 0,
    streak: d.s ? { count: d.s[0], lastDay: d.s[1] } : undefined,
    today: d.t ? { day: d.t[0], xp: d.t[1] } : undefined,
    week: d.w ? { day: d.w[0], xp: d.w[1] } : undefined,
    srs,
    bestScores: d.b ?? {},
    saved,
  }
}

// ---------------------------------------------------------------------------
// Session state

export interface CloudProfile {
  display_name: string
  avatar: string
}

export interface CloudSession {
  user: { id: string; username: string }
}

type SyncStatus = 'off' | 'signed-out' | 'syncing' | 'synced' | 'error'

interface CloudState {
  session: CloudSession | null
  profile: CloudProfile | null
  status: SyncStatus
  lastSync: number | null
  error: string | null
}

export const useCloud = create<CloudState>(() => ({
  session: null,
  profile: null,
  status: cloudEnabled ? 'signed-out' : 'off',
  lastSync: null,
  error: null,
}))

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

const ERRORS: Record<string, string> = {
  invalid_credentials: 'Sai tên tài khoản hoặc mật khẩu.',
  username_taken: 'Tên tài khoản này đã có người dùng, hãy chọn tên khác.',
  invalid_username: 'Tên tài khoản không hợp lệ.',
  weak_password: 'Mật khẩu cần từ 6 ký tự.',
  not_signed_in: 'Bạn cần đăng nhập.',
  invalid_profile: 'Tên hoặc ảnh đại diện chưa hợp lệ.',
  too_large: 'Dữ liệu quá lớn để đồng bộ.',
}

/** A message for an API error code (the errors of the community tab are in community.ts). */
export const apiMessage = (code: string, extra: Record<string, string> = {}) => extra[code] ?? ERRORS[code] ?? code

const TOKEN_KEY = 'vpngoplay-token'
const token = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set: (value: string | null) => {
    try {
      if (value) localStorage.setItem(TOKEN_KEY, value)
      else localStorage.removeItem(TOKEN_KEY)
    } catch {
      // storage unavailable: the account only lasts until the tab closes
    }
  },
}

/** Calls the API as the signed-in account; throws an Error with a readable message, code in `.code`. */
export async function api<T = unknown>(
  path: string,
  init: { method?: string; body?: unknown } = {},
  messages: Record<string, string> = {},
): Promise<T> {
  const t = token.get()
  const res = await fetch(`${API}/v1${path}`, {
    method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
    headers: {
      ...(t ? { Authorization: `Bearer ${t}` } : {}),
      ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  }).catch(() => {
    throw new Error('Không kết nối được máy chủ.')
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const code = String(data?.error ?? res.status)
    if (res.status === 401 && t && code === 'not_signed_in') endSession()
    throw Object.assign(new Error(apiMessage(code, messages)), { code })
  }
  return data as T
}

/** WebSocket address of a room, with the token the API checks. */
export const roomUrl = (code: string) =>
  `${API.replace(/^http/, 'ws')}/v1/rooms/${code}?token=${encodeURIComponent(token.get() ?? '')}`

interface Signed {
  token: string
  user: { id: string; username: string }
  profile: { name: string; avatar: string }
}

function start({ token: t, user, profile }: Signed) {
  token.set(t)
  useCloud.setState({ session: { user }, profile: { display_name: profile.name, avatar: profile.avatar } })
}

// The session is dropped locally (expired or revoked token).
function endSession() {
  token.set(null)
  pulled = null
  sent = null
  useCloud.setState({ session: null, profile: null, status: 'signed-out', lastSync: null })
}

/** Signs in again from the token kept on this device, if any. */
export async function restoreSession() {
  if (!cloudEnabled || !token.get()) return
  try {
    const me = await api<Signed & { data: Partial<PackedProgress> | null }>('/me')
    useCloud.setState({
      session: { user: me.user },
      profile: { display_name: me.profile.name, avatar: me.profile.avatar },
    })
  } catch (e) {
    if ((e as { code?: string }).code !== 'not_signed_in') useCloud.setState({ status: 'error', error: message(e) })
  }
}

/** Sets the display name and/or avatar on the leaderboards. */
export async function updateProfile(patch: Partial<CloudProfile>) {
  if (!useCloud.getState().session) return
  const saved = await api<{ name: string; avatar: string }>('/me/profile', {
    method: 'PUT',
    body: { name: patch.display_name, avatar: patch.avatar },
  })
  useCloud.setState({ profile: { display_name: saved.name, avatar: saved.avatar } })
}

// The account whose progress was merged into this device's: uploading before that would overwrite it.
let pulled: string | null = null
// The document last uploaded for the signed-in account, so an unchanged one isn't sent again.
let sent: { userId: string; json: string } | null = null

/** Uploads the progress (one request, and only when it changed since the last upload). */
export async function pushProgress(games: readonly string[]) {
  const userId = useCloud.getState().session?.user.id
  if (!userId) return
  if (pulled !== userId) {
    await pullProgress()
    if (pulled !== userId) return
  }
  const packed = packProgress(snapshotOf(useProgress.getState()), games)
  const json = JSON.stringify(packed)
  if (sent?.userId === userId && sent.json === json) return
  useCloud.setState({ status: 'syncing', error: null })
  try {
    await api('/me/progress', { method: 'PUT', body: { data: packed } })
  } catch (e) {
    useCloud.setState({ status: 'error', error: message(e) })
    return
  }
  sent = { userId, json }
  useCloud.setState({ status: 'synced', lastSync: Date.now() })
}

/** Downloads the account (name, avatar and progress) and merges its progress into this device's. */
export async function pullProgress() {
  const userId = useCloud.getState().session?.user.id
  if (!userId) return
  useCloud.setState({ status: 'syncing', error: null })
  try {
    const me = await api<Signed & { data: Partial<PackedProgress> | null }>('/me')
    useCloud.setState({ profile: { display_name: me.profile.name, avatar: me.profile.avatar } })
    useProgress.setState(mergeProgress(snapshotOf(useProgress.getState()), unpackProgress(me.data)))
  } catch (e) {
    useCloud.setState({ status: 'error', error: message(e) })
    return
  }
  pulled = userId
  useCloud.setState({ status: 'synced', lastSync: Date.now() })
}

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/

/** Creates an account with a username and password, signed in right away. */
export async function signUp(username: string, password: string, name: string) {
  start(await api<Signed>('/auth/signup', { body: { username, password, name } }))
}

export async function signIn(username: string, password: string) {
  start(await api<Signed>('/auth/login', { body: { username, password } }))
}

export async function signOut() {
  await api('/auth/logout', { method: 'POST', body: {} }).catch(() => {})
  endSession()
}

// ---------------------------------------------------------------------------
// Leaderboards

export interface LeaderboardRow {
  rank: number
  user_id: string
  display_name: string
  avatar: string
  value: number
}

export function fetchLeaderboard(board: { kind: 'xp'; period: 'week' | 'all' } | { kind: 'game'; game: string }) {
  if (!cloudEnabled) return Promise.resolve([] as LeaderboardRow[])
  return api<LeaderboardRow[]>(
    board.kind === 'xp' ? `/leaderboard?kind=xp&period=${board.period}` : `/leaderboard?kind=game&game=${board.game}`,
  )
}
