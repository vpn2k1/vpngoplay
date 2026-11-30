import type { ComponentType, ImgHTMLAttributes } from 'react'

export function picture(src: string): IconType {
  return function Picture({ className, ...props }) {
    return <img src={src} alt="" draggable={false} decoding="async" {...props} className={`fluent-icon ${className ?? ''}`} />
  }
}
const FlagCn = picture('/images/icons/circle-flags-cn.png')
const FlagGb = picture('/images/icons/circle-flags-gb.png')
const FlagJp = picture('/images/icons/circle-flags-jp.png')
const FlagVn = picture('/images/icons/circle-flags-vn.png')
const BackhandIndexPointingUp = picture('/images/icons/fluent-emoji-backhand-index-pointing-up.png')
const Balloon = picture('/images/icons/fluent-emoji-balloon.png')
const Books = picture('/images/icons/fluent-emoji-books.png')
const BookmarkTabs = picture('/images/icons/fluent-emoji-bookmark-tabs.png')
const Brain = picture('/images/icons/fluent-emoji-brain.png')
const Brick = picture('/images/icons/fluent-emoji-brick.png')
const Briefcase = picture('/images/icons/fluent-emoji-briefcase.png')
const Bullseye = picture('/images/icons/fluent-emoji-bullseye.png')
const BustsInSilhouette = picture('/images/icons/fluent-emoji-busts-in-silhouette.png')
const CardIndexDividers = picture('/images/icons/fluent-emoji-card-index-dividers.png')
const CheckMarkButton = picture('/images/icons/fluent-emoji-check-mark-button.png')
const Child = picture('/images/icons/fluent-emoji-child.png')
const Compass = picture('/images/icons/fluent-emoji-compass.png')
const CrossMark = picture('/images/icons/fluent-emoji-cross-mark.png')
const Ear = picture('/images/icons/fluent-emoji-ear.png')
const Fire = picture('/images/icons/fluent-emoji-fire.png')
const Fox = picture('/images/icons/fluent-emoji-fox.png')
const FramedPicture = picture('/images/icons/fluent-emoji-framed-picture.png')
const FrontFacingBabyChick = picture('/images/icons/fluent-emoji-front-facing-baby-chick.png')
const GlowingStar = picture('/images/icons/fluent-emoji-glowing-star.png')
const GraduationCap = picture('/images/icons/fluent-emoji-graduation-cap.png')
const DeciduousTree = picture('/images/icons/fluent-emoji-deciduous-tree.png')
const SnowCappedMountain = picture('/images/icons/fluent-emoji-snow-capped-mountain.png')
const Hammer = picture('/images/icons/fluent-emoji-hammer.png')
const Hamster = picture('/images/icons/fluent-emoji-hamster.png')
const KnockedOutFace = picture('/images/icons/fluent-emoji-knocked-out-face.png')
const SquintingFaceWithTongue = picture('/images/icons/fluent-emoji-squinting-face-with-tongue.png')
const Headphone = picture('/images/icons/fluent-emoji-headphone.png')
const HourglassDone = picture('/images/icons/fluent-emoji-hourglass-done.png')
const OpenBook = picture('/images/icons/fluent-emoji-open-book.png')
const SpeakingHead = picture('/images/icons/fluent-emoji-speaking-head.png')
const Herb = picture('/images/icons/fluent-emoji-herb.png')
const HighVoltage = picture('/images/icons/fluent-emoji-high-voltage.png')
const Rabbit = picture('/images/icons/fluent-emoji-rabbit-face.png')
const Turtle = picture('/images/icons/fluent-emoji-turtle.png')
const Joystick = picture('/images/icons/fluent-emoji-joystick.png')
const VideoGame = picture('/images/icons/fluent-emoji-video-game.png')
const Crown = picture('/images/icons/fluent-emoji-crown.png')
const ClapperBoard = picture('/images/icons/fluent-emoji-clapper-board.png')
const PeopleHugging = picture('/images/icons/fluent-emoji-people-hugging.png')
const Ladder = picture('/images/icons/fluent-emoji-ladder.png')
const Keyboard = picture('/images/icons/fluent-emoji-keyboard.png')
const Memo = picture('/images/icons/fluent-emoji-memo.png')
const LightBulb = picture('/images/icons/fluent-emoji-light-bulb.png')
const Owl = picture('/images/owl-mascot.png')
const Panda = picture('/images/icons/fluent-emoji-panda.png')
const PartyPopper = picture('/images/icons/fluent-emoji-party-popper.png')
const PuzzlePiece = picture('/images/icons/fluent-emoji-puzzle-piece.png')
const Pushpin = picture('/images/icons/fluent-emoji-pushpin.png')
const RacingCar = picture('/images/icons/fluent-emoji-racing-car.png')
const RedQuestionMark = picture('/images/icons/fluent-emoji-red-question-mark.png')
const RedHeart = picture('/images/icons/fluent-emoji-red-heart.png')
const RepeatButton = picture('/images/icons/fluent-emoji-repeat-button.png')
const Rocket = picture('/images/icons/fluent-emoji-rocket.png')
const Seedling = picture('/images/icons/fluent-emoji-seedling.png')
const Snake = picture('/images/icons/fluent-emoji-snake.png')
const SpeakerHighVolume = picture('/images/icons/fluent-emoji-speaker-high-volume.png')
const Star = picture('/images/icons/fluent-emoji-star.png')
const TRex = picture('/images/icons/fluent-emoji-t-rex.png')
const ThinkingFace = picture('/images/icons/fluent-emoji-thinking-face.png')
const Trophy = picture('/images/icons/fluent-emoji-trophy.png')
const WavingHand = picture('/images/icons/fluent-emoji-waving-hand.png')
const WhiteHeart = picture('/images/icons/fluent-emoji-white-heart.png')
const WorldMap = picture('/images/icons/fluent-emoji-world-map.png')
const WritingHand = picture('/images/icons/fluent-emoji-writing-hand.png')
const SpeechBalloon = picture('/images/icons/fluent-emoji-speech-balloon.png')
const Scroll = picture('/images/icons/fluent-emoji-scroll.png')
const RedApple = picture('/images/icons/fluent-emoji-red-apple.png')
const StudioMicrophone = picture('/images/icons/fluent-emoji-studio-microphone.png')
const ForkAndKnifeWithPlate = picture('/images/icons/fluent-emoji-fork-and-knife-with-plate.png')
const ShoppingBags = picture('/images/icons/fluent-emoji-shopping-bags.png')
const Hotel = picture('/images/icons/fluent-emoji-hotel.png')
const Hospital = picture('/images/icons/fluent-emoji-hospital.png')
const TelephoneReceiver = picture('/images/icons/fluent-emoji-telephone-receiver.png')
const Necktie = picture('/images/icons/fluent-emoji-necktie.png')
const AdmissionTickets = picture('/images/icons/fluent-emoji-admission-tickets.png')
const FlexedBiceps = picture('/images/icons/fluent-emoji-flexed-biceps.png')
const InputLatinLetters = picture('/images/icons/fluent-emoji-input-latin-letters.png')
const Robot = picture('/images/icons/fluent-emoji-robot.png')
const TriangularFlag = picture('/images/icons/fluent-emoji-triangular-flag.png')
const Bell = picture('/images/icons/fluent-emoji-bell.png')
const MoneyBag = picture('/images/icons/fluent-emoji-money-bag.png')
const Pick = picture('/images/icons/fluent-emoji-pick.png')
const GoalNet = picture('/images/icons/fluent-emoji-goal-net.png')
const SnowmanIcon = picture('/images/icons/fluent-emoji-snowman.png')
const MagnifyingGlassTiltedLeft = picture('/images/icons/fluent-emoji-magnifying-glass-tilted-left.png')
const FishingPole = picture('/images/icons/fluent-emoji-fishing-pole.png')
const Basket = picture('/images/icons/fluent-emoji-basket.png')
const HollowRedCircle = picture('/images/icons/fluent-emoji-hollow-red-circle.png')
const GameDie = picture('/images/icons/fluent-emoji-game-die.png')
const BombIcon = picture('/images/icons/fluent-emoji-bomb.png')
const Key = picture('/images/icons/fluent-emoji-key.png')
const GreenSquare = picture('/images/icons/fluent-emoji-green-square.png')
const LinkIcon = picture('/images/icons/fluent-emoji-link.png')
const FerrisWheel = picture('/images/icons/fluent-emoji-ferris-wheel.png')
import type { CourseLevel, GameSpeed, GrammarGroup, Lang, Track } from '../lib/types'

export type IconType = ComponentType<ImgHTMLAttributes<HTMLImageElement>>

export const FLAG: Record<Lang, IconType> = { en: FlagGb, ja: FlagJp, zh: FlagCn }
export const TRACK_ICON: Record<Track, IconType> = { kids: Child, work: Briefcase, exam: GraduationCap }
/** Course levels grow like a plant: seedling → herb → tree, then the summit past the standard lists */
export const COURSE_ICON: Record<CourseLevel, IconType> = {
  basic: Seedling,
  intermediate: Herb,
  advanced: DeciduousTree,
  expert: SnowCappedMountain,
}
/** Friendly guide character per language */
export const MASCOT: Record<Lang, IconType> = { en: Owl, ja: Fox, zh: Panda }

export const EXERCISE_ICON = {
  flashcard: CardIndexDividers,
  match: PuzzlePiece,
  quiz: RedQuestionMark,
  listen: Ear,
  cloze: Memo,
  sentence: Brick,
  dictation: Headphone,
} satisfies Record<string, IconType>

export const GAME_ICON: Record<string, IconType> = {
  shooter: Rocket,
  dino: TRex,
  racing: RacingCar,
  whack: Hammer,
  flappy: FrontFacingBabyChick,
  rain: Balloon,
  memory: Brain,
  snake: Snake,
  truefalse: CheckMarkButton,
  tug: FlexedBiceps,
  bingo: AdmissionTickets,
  spell: InputLatinLetters,
  millionaire: MoneyBag,
  goldenbell: Bell,
  goldminer: Pick,
  penalty: GoalNet,
  hangman: SnowmanIcon,
  wordsearch: MagnifyingGlassTiltedLeft,
  fishing: FishingPole,
  catch: Basket,
  tictactoe: HollowRedCircle,
  snakesladders: GameDie,
  bomb: BombIcon,
  crossword: Key,
  wordle: GreenSquare,
  wordchain: LinkIcon,
  wordwheel: FerrisWheel,
}

/** Icons for game modes; modes without one (kana / hanzi sets) show their glyph instead. */
const MODE_ICON: Record<string, IconType> = {
  meaning: FlagVn,
  write: Keyboard,
  choice: BackhandIndexPointingUp,
  reverse: RepeatButton,
  picture: FramedPicture,
  easy: Seedling,
  hard: Brain,
  listen: Ear,
}

export const GRAMMAR_ICON: Record<GrammarGroup, IconType> = {
  tenses: HourglassDone,
  grammar: OpenBook,
  sounds: SpeakingHead,
}

export const SPEED_ICON: Record<GameSpeed, IconType> = { slow: Turtle, normal: Rabbit, fast: HighVoltage }

/** Illustrations for conversation scenes (Dialogue.icon in public/talk/*.json) */
export const TALK_ICON: Record<string, IconType> = {
  greeting: WavingHand,
  restaurant: ForkAndKnifeWithPlate,
  shopping: ShoppingBags,
  directions: Compass,
  hotel: Hotel,
  doctor: Hospital,
  phone: TelephoneReceiver,
  interview: Necktie,
}

export function ModeIcon({ mode, className }: { mode: { id: string; icon: string }; className?: string }) {
  const Icon = MODE_ICON[mode.id]
  if (Icon) return <Icon className={className} aria-hidden />
  return (
    <span className={`inline-flex items-center justify-center font-black leading-none ${className ?? ''}`} aria-hidden>
      {mode.icon}
    </span>
  )
}

export {
  BookmarkTabs,
  BustsInSilhouette,
  Robot,
  TriangularFlag,
  OpenBook,
  Books,
  CheckMarkButton,
  CrossMark,
  Ear,
  Bullseye,
  Compass,
  Fire,
  FlagVn,
  GlowingStar,
  Hamster,
  HighVoltage,
  Joystick,
  VideoGame,
  Crown,
  ClapperBoard,
  Headphone,
  RedQuestionMark,
  PeopleHugging,
  Ladder,
  KnockedOutFace,
  LightBulb,
  PartyPopper,
  Pushpin,
  RedHeart,
  SpeakerHighVolume,
  SquintingFaceWithTongue,
  Star,
  ThinkingFace,
  Trophy,
  WavingHand,
  WhiteHeart,
  WorldMap,
  WritingHand,
  SpeechBalloon,
  Scroll,
  RedApple,
  StudioMicrophone,
}
