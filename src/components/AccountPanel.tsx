import { Link } from '@tanstack/react-router'
import { zodResolver } from '@hookform/resolvers/zod'
import { CloudOff, LogIn, LogOut, RefreshCw, UserPlus } from './ui-icons'
import { useEffect, useState, type ComponentProps } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ARCADE_GAME_IDS } from '../arcade/gameIds'
import {
  USERNAME_RE,
  pushProgress,
  signIn,
  signOut,
  signUp,
  cloudEnabled,
  updateProfile,
  useCloud,
} from '../lib/cloud'
import { useProgress } from '../lib/store'
import { Button, cx } from './ui'

const AVATARS = ['🙂', '😎', '🦊', '🐼', '🦉', '🐯', '🐸', '🐙', '🦄', '🚀', '⭐', '🔥']

const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(USERNAME_RE, '3–20 ký tự: chữ không dấu, số hoặc dấu gạch dưới (_)')
const name = z.string().trim().min(1, 'Nhập tên hiển thị').max(32, 'Tối đa 32 ký tự')
const signInSchema = z.object({ username, password: z.string().min(1, 'Nhập mật khẩu') })
const signUpSchema = z
  .object({
    username,
    name,
    password: z.string().min(6, 'Mật khẩu ít nhất 6 ký tự').max(72, 'Tối đa 72 ký tự'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Mật khẩu nhập lại chưa khớp' })
const nameSchema = z.object({ name })

const input =
  'w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-900'

function Field({ label, error, ...props }: { label: string; error?: string } & ComponentProps<'input'>) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-bold">{label}</span>
      <input className={input} {...props} />
      {error && <p className="mt-1 text-sm text-rose-600">{error}</p>}
    </label>
  )
}

const usernameInput = { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false, maxLength: 20 } as const

function SignInForm() {
  const [error, setError] = useState<string | null>(null)
  const form = useForm({ resolver: zodResolver(signInSchema), defaultValues: { username: '', password: '' } })
  const { errors } = form.formState

  const submit = form.handleSubmit(async (v) => {
    setError(null)
    try {
      await signIn(v.username, v.password)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  })

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field
        label="Tên tài khoản"
        autoComplete="username"
        {...usernameInput}
        error={errors.username?.message}
        {...form.register('username')}
      />
      <Field
        label="Mật khẩu"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...form.register('password')}
      />
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
        <LogIn className="size-4" /> Đăng nhập
      </Button>
    </form>
  )
}

function SignUpForm() {
  const [error, setError] = useState<string | null>(null)
  const learnerName = useProgress((s) => s.profile?.name ?? '')
  const form = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: { username: '', name: learnerName.slice(0, 32), password: '', confirm: '' },
  })
  const { errors } = form.formState

  const submit = form.handleSubmit(async (v) => {
    setError(null)
    try {
      await signUp(v.username, v.password, v.name)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  })

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field
        label="Tên tài khoản (dùng để đăng nhập)"
        autoComplete="username"
        placeholder="vd: minh_anh"
        {...usernameInput}
        error={errors.username?.message}
        {...form.register('username')}
      />
      <Field
        label="Tên hiển thị (trên bảng xếp hạng)"
        maxLength={32}
        error={errors.name?.message}
        {...form.register('name')}
      />
      <Field
        label="Mật khẩu"
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        {...form.register('password')}
      />
      <Field
        label="Nhập lại mật khẩu"
        type="password"
        autoComplete="new-password"
        error={errors.confirm?.message}
        {...form.register('confirm')}
      />
      <p className="text-xs text-slate-500">
        Không cần email. Hãy ghi nhớ mật khẩu: tài khoản không gắn email nên không tự lấy lại mật khẩu được.
      </p>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <p className="text-xs text-slate-500">
        Trước khi tạo tài khoản, hãy đọc <Link to="/terms" className="underline">Điều khoản sử dụng</Link> và <Link to="/privacy" className="underline">Chính sách bảo mật</Link>.
      </p>
      <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
        <UserPlus className="size-4" /> Tạo tài khoản
      </Button>
    </form>
  )
}

const tab = (active: boolean) =>
  cx(
    'flex-1 rounded-xl px-3 py-2 text-center text-sm font-bold transition',
    active ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300',
  )

function SignIn() {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">
        Đăng nhập để lưu tiến độ lên cloud (học tiếp trên máy khác) và có tên trên bảng xếp hạng. Tiến độ đang có trên
        máy này sẽ được gộp vào tài khoản.
      </p>
      <div className="flex gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-900">
        <button type="button" onClick={() => setMode('sign-in')} className={tab(mode === 'sign-in')}>
          Đăng nhập
        </button>
        <button type="button" onClick={() => setMode('sign-up')} className={tab(mode === 'sign-up')}>
          Tạo tài khoản
        </button>
      </div>
      {mode === 'sign-in' ? <SignInForm /> : <SignUpForm />}
    </div>
  )
}

function Account() {
  const session = useCloud((s) => s.session)
  const profile = useCloud((s) => s.profile)
  const status = useCloud((s) => s.status)
  const lastSync = useCloud((s) => s.lastSync)
  const syncError = useCloud((s) => s.error)
  const handle = session?.user.username
  const [saved, setSaved] = useState(false)
  const form = useForm({ resolver: zodResolver(nameSchema), defaultValues: { name: profile?.display_name ?? '' } })

  useEffect(() => {
    if (profile) form.reset({ name: profile.display_name })
  }, [profile?.display_name]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = form.handleSubmit(async ({ name }) => {
    await updateProfile({ display_name: name })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate font-bold">@{handle}</div>
          <div className="text-sm text-slate-500">
            {status === 'syncing'
              ? 'Đang đồng bộ…'
              : status === 'error'
                ? `Lỗi đồng bộ: ${syncError}`
                : lastSync
                  ? `Đã đồng bộ lúc ${new Date(lastSync).toLocaleTimeString('vi-VN')}`
                  : 'Đã đăng nhập'}
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            onClick={() => pushProgress(ARCADE_GAME_IDS)}
            disabled={status === 'syncing'}
          >
            <RefreshCw className={cx('size-4', status === 'syncing' && 'animate-spin')} /> Đồng bộ
          </Button>
          <Button variant="ghost" onClick={() => signOut()}>
            <LogOut className="size-4" /> Đăng xuất
          </Button>
        </div>
      </div>

      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm font-bold">Tên trên bảng xếp hạng</span>
          <div className="flex gap-2">
            <input className={input} maxLength={32} {...form.register('name')} />
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {saved ? 'Đã lưu' : 'Lưu'}
            </Button>
          </div>
          {form.formState.errors.name && (
            <p className="mt-1 text-sm text-rose-600">{form.formState.errors.name.message}</p>
          )}
        </label>
      </form>
      <div>
        <span className="mb-1 block text-sm font-bold">Avatar</span>
        <div className="flex flex-wrap gap-2">
          {AVATARS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => updateProfile({ avatar: a })}
              aria-pressed={profile?.avatar === a}
              className={cx(
                'flex size-11 items-center justify-center rounded-2xl border-2 text-2xl transition hover:scale-110',
                profile?.avatar === a
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950'
                  : 'border-slate-200 dark:border-slate-700',
              )}
            >
              {a}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-slate-500">
        Bảng xếp hạng chỉ hiện tên hiển thị và avatar. Khi đăng xuất, tiến độ vẫn còn trên máy này.
      </p>
    </div>
  )
}

/** Settings → Tài khoản: sign in, sync status, leaderboard name and avatar. */
export function AccountPanel() {
  const session = useCloud((s) => s.session)
  if (!cloudEnabled)
    return (
      <p className="flex gap-2 text-sm text-slate-500">
        <CloudOff className="mt-0.5 size-4 shrink-0" />
        Chưa bật tài khoản: tiến độ đang lưu trên máy này. Người quản trị cần đặt VITE_API_URL (xem README).
      </p>
    )
  return session ? <Account /> : <SignIn />
}
