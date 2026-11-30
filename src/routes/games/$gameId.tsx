import { useSuspenseQueries, useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { z } from 'zod'
import { ArcadeShell } from '../../arcade/ArcadeShell'
import { ALL_WORDS, combineDecks } from '../../arcade/challenge'
import { ARCADE_GAMES, randomGameId, type ArcadeGame, type ArcadeGameId } from '../../arcade/games'
import { vocabQuery } from '../../arcade/vocab'
import { Bookmark, Dices, GraduationCap } from '../../components/ui-icons'
import { COURSE_ICON, FLAG, GAME_ICON, GlowingStar, RedApple, Scroll, TRACK_ICON } from '../../components/icons'
import { cx } from '../../components/ui'
import { catalogQuery, courseQuery, coursesQuery, deckQuery, decksQuery, type TopicDeckSummary } from '../../lib/api'
import {
  MIN_REVIEW_WORDS,
  REVIEW_LEARNED,
  REVIEW_SAVED,
  isReviewSource,
  learnedDeck,
  learnedDeckIds,
  savedDeck,
  savedWordsOf,
  type ReviewSource,
} from '../../lib/review'
import { currentLang, useLang } from '../../lib/lang'
import { useProgress } from '../../lib/store'
import { useTrack } from '../../lib/track'
import { COURSE_LABEL, TRACKS, type CourseSummary, type Deck } from '../../lib/types'

export const Route = createFileRoute('/games/$gameId')({
  validateSearch: z.object({
    /** a topic deck id, a course id (all its words), "all" for every topic deck of the language,
     *  or a review set: "saved" (word book) / "learned" (every studied word) */
    deck: z.string().optional(),
  }),
  beforeLoad: ({ params }) => {
    if (!(params.gameId in ARCADE_GAMES)) throw notFound()
  },
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(catalogQuery),
      context.queryClient.ensureQueryData(coursesQuery),
      // Word games that check answers against the whole vocabulary get it before they start.
      (ARCADE_GAMES[params.gameId as ArcadeGameId] as ArcadeGame | undefined)?.vocab &&
        context.queryClient.ensureQueryData(vocabQuery(currentLang())),
    ]),
  component: GamePage,
})

const REVIEW_SOURCES = [
  { id: REVIEW_SAVED, label: 'Sổ từ của tôi', Icon: Bookmark, empty: 'bấm 🔖 để lưu từ' },
  { id: REVIEW_LEARNED, label: 'Tất cả từ đã học', Icon: GraduationCap, empty: 'học thêm vài bài' },
] as const

function DeckGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-bold text-slate-500">{title}</p>
      <div className="grid gap-2 sm:grid-cols-2">{children}</div>
    </div>
  )
}

const chip = (active: boolean) =>
  cx(
    'flex items-center gap-2 rounded-2xl border-2 border-b-4 px-3 py-2 text-left text-sm font-bold transition',
    active
      ? 'border-indigo-500 bg-indigo-50 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-100'
      : 'border-slate-200 hover:border-slate-300 dark:border-slate-700',
  )

function GamePage() {
  const { gameId } = Route.useParams()
  const search = Route.useSearch()
  const game: ArcadeGame = ARCADE_GAMES[gameId as ArcadeGameId]
  const track = useTrack()
  const { lang, info } = useLang()
  const LangFlag = FLAG[lang]

  const { data: catalog } = useSuspenseQuery(catalogQuery)
  const { data: courses } = useSuspenseQuery(coursesQuery)
  const langDecks = catalog.filter((d) => d.lang === lang)
  // Only courses with enough generated lessons to play with.
  const langCourses = courses.filter((c) => c.lang === lang && c.wordCount >= MIN_REVIEW_WORDS)
  // Every word set is offered alike: the learner's group doesn't pick or hide any of them here.
  const topicDecks = langDecks.filter((d) => !d.category)
  const idiomDecks = langDecks.filter((d) => d.category === 'idioms')
  const themeDecks = langDecks.filter((d) => d.category === 'themes')
  const allSaved = useProgress((s) => s.saved)
  const savedWords = useMemo(() => {
    if (search.deck !== REVIEW_SAVED) return []
    return savedWordsOf(allSaved, lang)
  }, [allSaved, lang, search.deck])
  const savedCount = useMemo(
    () => Object.values(allSaved).filter((word) => word.lang === lang).length,
    [allSaved, lang],
  )
  // Studied words as of opening the page: games schedule reviews when they end, and
  // reloading the word set right then would throw away the results screen.
  const [srs] = useState(() => useProgress.getState().srs)
  const learned = useMemo(() => {
    let count = 0
    const keys: string[] | null = search.deck === REVIEW_LEARNED ? [] : null
    for (const key of Object.keys(srs)) {
      if (!key.startsWith(`${lang}-`)) continue
      count++
      keys?.push(key)
    }
    return { count, keys: keys ?? [] }
  }, [lang, search.deck, srs])
  const learnedKeys = learned.keys
  const reviewCount: Record<ReviewSource, number> = { saved: savedCount, learned: learned.count }

  const usesDeck = game.usesDeck !== false
  const valid =
    search.deck === ALL_WORDS ||
    (isReviewSource(search.deck) && reviewCount[search.deck] >= MIN_REVIEW_WORDS) ||
    [...langDecks, ...langCourses].some((d) => d.id === search.deck)
  // No word set is picked for the player: games that use one wait on the menu until a set is chosen.
  // The others (Mưa chữ plays the writing systems) only need a deck for the shell.
  const choice = valid ? (search.deck as string) : usesDeck ? null : langDecks[0].id
  const isCourse = langCourses.some((c) => c.id === choice)
  // TanStack Query memoises the combined deck while `combine` and the results are unchanged.
  const combine = useCallback(
    (results: { data: Deck }[]): Deck | null => {
      const loaded = results.map((r) => r.data)
      return choice === ALL_WORDS ? combineDecks(lang, loaded, track) : (loaded[0] ?? null)
    },
    [choice, lang, track],
  )
  // A course is a Deck with an extra lesson list; games only need the Deck part.
  const queries =
    choice === null || isReviewSource(choice)
      ? []
      : isCourse
        ? [courseQuery(choice) as unknown as ReturnType<typeof deckQuery>]
        : (choice === ALL_WORDS ? topicDecks.map((d) => d.id) : [choice]).map((id) => deckQuery(id))
  const loaded = useSuspenseQueries({ queries, combine })
  const { data: learnedDecks } = useSuspenseQuery(
    decksQuery(choice === REVIEW_LEARNED ? learnedDeckIds(learnedKeys) : []),
  )
  const deck = useMemo(
    () =>
      choice === REVIEW_SAVED
        ? savedDeck(lang, savedWords)
        : choice === REVIEW_LEARNED
          ? learnedDeck(lang, learnedDecks, learnedKeys)
          : loaded,
    [choice, lang, savedWords, learnedDecks, learnedKeys, loaded],
  )
  const totalWords = topicDecks.reduce((n, d) => n + d.wordCount, 0)
  const nextGame = useMemo(() => randomGameId(gameId), [gameId])

  const courseChip = (c: CourseSummary) => {
    const Icon = COURSE_ICON[c.level]
    return (
      <Link
        key={c.id}
        to="/games/$gameId"
        params={{ gameId }}
        search={{ deck: c.id }}
        replace
        className={chip(choice === c.id)}
      >
        <Icon className="size-6 shrink-0" />
        <span className="min-w-0">
          <span className="block truncate">Lộ trình {COURSE_LABEL[c.level]}</span>
          <span className="block text-xs font-medium text-slate-500">
            {c.range} · {c.wordCount.toLocaleString('vi-VN')} từ
          </span>
        </span>
      </Link>
    )
  }

  const deckChip = (d: TopicDeckSummary) => {
    const Track = d.category === 'idioms' ? Scroll : d.category === 'themes' ? RedApple : TRACK_ICON[d.track]
    return (
      <Link
        key={d.id}
        to="/games/$gameId"
        params={{ gameId }}
        search={{ deck: d.id }}
        replace
        className={chip(choice === d.id)}
      >
        <Track className="size-6 shrink-0" />
        <span className="min-w-0">
          <span className="block truncate">{d.title}</span>
          <span className="block text-xs font-medium text-slate-500">
            {d.category === 'idioms' ? 'Thành ngữ' : d.category === 'themes' ? 'Chủ đề từ vựng' : TRACKS[d.track].label}{' '}
            · {d.level} · {d.wordCount} từ
          </span>
        </span>
      </Link>
    )
  }

  const setup = (
    <div className="space-y-4">
      {choice !== null && isReviewSource(choice) && (
        <Link
          to="/games/$gameId"
          params={{ gameId: nextGame }}
          search={{ deck: choice }}
          className="flex items-center justify-center gap-2 rounded-2xl bg-amber-100 px-4 py-2.5 text-sm font-bold text-amber-800 transition hover:bg-amber-200 dark:bg-amber-950 dark:text-amber-200"
        >
          <Dices className="size-5" /> Đổi sang trò ngẫu nhiên khác
        </Link>
      )}
      <p className="flex items-center gap-2 text-sm font-bold">
        <LangFlag className="size-6 shrink-0" /> {info.label}
        <span className="font-medium text-slate-400">· đổi ngôn ngữ ở lá cờ trên cùng</span>
      </p>
      {usesDeck && (
        <fieldset className="space-y-3">
          <legend className="mb-2 text-sm font-bold text-slate-400 uppercase">
            Bộ từ {choice === null && <span className="text-rose-500 normal-case">· chọn một bộ để chơi</span>}
          </legend>
          <DeckGroup title="Ôn tập">
            {REVIEW_SOURCES.map(({ id, label, Icon, empty }) => {
              const count = reviewCount[id]
              const ready = count >= MIN_REVIEW_WORDS
              const body = (
                <>
                  <Icon className="size-6 shrink-0 text-amber-500" />
                  <span className="min-w-0">
                    <span className="block truncate">{label}</span>
                    <span className="block text-xs font-medium text-slate-500">
                      {ready ? `Ôn tập · ${count} từ` : `${count}/${MIN_REVIEW_WORDS} từ — ${empty}`}
                    </span>
                  </span>
                </>
              )
              return ready ? (
                <Link
                  key={id}
                  to="/games/$gameId"
                  params={{ gameId }}
                  search={{ deck: id }}
                  replace
                  className={chip(choice === id)}
                >
                  {body}
                </Link>
              ) : (
                <div key={id} className={cx(chip(false), 'cursor-not-allowed opacity-50')} aria-disabled>
                  {body}
                </div>
              )
            })}
          </DeckGroup>
          {langCourses.length > 0 && <DeckGroup title="Lộ trình">{langCourses.map(courseChip)}</DeckGroup>}
          <DeckGroup title="Chủ đề">
            <Link
              to="/games/$gameId"
              params={{ gameId }}
              search={{ deck: ALL_WORDS }}
              replace
              className={chip(choice === ALL_WORDS)}
            >
              <GlowingStar className="size-6 shrink-0" />
              <span>
                Tất cả chủ đề <span className="font-medium text-slate-500">· {totalWords} từ</span>
              </span>
            </Link>
            {topicDecks.map(deckChip)}
          </DeckGroup>
          {themeDecks.length > 0 && <DeckGroup title="Chủ đề từ vựng">{themeDecks.map(deckChip)}</DeckGroup>}
          {idiomDecks.length > 0 && <DeckGroup title="Thành ngữ">{idiomDecks.map(deckChip)}</DeckGroup>}
        </fieldset>
      )}
    </div>
  )

  if (deck && deck.words.length < MIN_REVIEW_WORDS)
    return (
      <div className="py-16 text-center">
        <p className="text-lg font-bold">
          Chưa đủ từ để chơi ({deck.words.length}/{MIN_REVIEW_WORDS}).
        </p>
        <Link to="/review" className="mt-3 inline-block text-indigo-600 hover:underline">
          Về trang Ôn tập
        </Link>
      </div>
    )

  return (
    <ArcadeShell
      key={`${game.id}:${deck?.id ?? ''}`}
      deck={deck}
      lang={lang}
      gameId={game.id}
      title={game.title}
      Icon={GAME_ICON[game.id]}
      intro={game.intro}
      controls={game.controls}
      modes={game.modes(lang)}
      Game={game.Game}
      trackSrs={game.trackSrs ?? true}
      paced={game.paced ?? true}
      setup={setup}
    />
  )
}
