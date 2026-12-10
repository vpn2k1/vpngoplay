import { Link } from '@tanstack/react-router'
import { useEffect } from 'react'
import { company } from '../lib/company'
import { legalPages, type LegalSlug } from '../lib/legal'

export const legalLinks = [
  { to: '/about', label: 'Giới thiệu' },
  { to: '/privacy', label: 'Chính sách bảo mật' },
  { to: '/terms', label: 'Điều khoản sử dụng' },
  { to: '/cookies', label: 'Cookie và lưu trữ trình duyệt' },
  { to: '/contact', label: 'Liên hệ và hỗ trợ' },
  { to: '/delete-account', label: 'Xóa tài khoản và dữ liệu' },
] as const

export function LegalFooter() {
  return (
    <footer className="mx-auto max-w-3xl border-t border-slate-200 px-4 py-6 text-center text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
      <nav aria-label="Thông tin và chính sách" className="flex flex-wrap justify-center gap-x-4 gap-y-2">
        {legalLinks.map(({ to, label }) => (
          <Link key={to} to={to} activeProps={{ className: 'font-bold text-indigo-600 dark:text-indigo-400' }} className="hover:underline">
            {label}
          </Link>
        ))}
      </nav>
      <p className="mt-3">© {new Date().getFullYear()} VPNGoPlay · <a href={company.website} className="hover:underline">{company.name}</a></p>
    </footer>
  )
}

export function LegalPage({ slug }: { slug: LegalSlug }) {
  const page = legalPages[slug]
  useEffect(() => {
    const previous = document.title
    document.title = page.title + ' | VPNGoPlay'
    return () => { document.title = previous }
  }, [page.title])

  return (
    <article className="space-y-6">
      <Link to="/" className="inline-block text-sm font-bold text-indigo-600 hover:underline dark:text-indigo-400">← Về trang chủ</Link>
      <header className="rounded-[2rem] bg-gradient-to-br from-indigo-700 to-fuchsia-800 p-6 text-white sm:p-8">
        <p className="text-sm font-bold text-white/80">VPNGoPlay · VPN Digital</p>
        <h1 className="mt-2 text-3xl font-black">{page.title}</h1>
        <p className="mt-3 leading-relaxed text-white/90">{page.intro}</p>
        {slug !== 'about' && slug !== 'contact' && <p className="mt-4 text-xs text-white/80">Phiên bản: 10/12/2026</p>}
      </header>
      <div className="space-y-6 rounded-[2rem] bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8 dark:bg-slate-900 dark:ring-slate-800">
        {page.sections.map(({ title, body }) => (
          <section key={title}>
            <h2 className="mb-2 text-lg font-black">{title}</h2>
            <p className="leading-relaxed text-slate-700 dark:text-slate-300">{body}</p>
          </section>
        ))}
        {slug === 'delete-account' && (
          <a href={'mailto:' + company.email + '?subject=' + encodeURIComponent('VPNGoPlay – Yêu cầu xóa tài khoản')} className="inline-block rounded-xl bg-indigo-600 px-4 py-3 font-bold text-white hover:bg-indigo-700">Gửi yêu cầu xóa tài khoản</a>
        )}
      </div>
      <section className="space-y-2 rounded-2xl border border-slate-200 p-5 text-sm dark:border-slate-800">
        <h2 className="text-lg font-black">Thông tin đơn vị vận hành</h2>
        <p className="font-bold">{company.legalName}</p>
        <p>Tên quốc tế: {company.internationalName} · Thương hiệu: {company.name}</p>
        <p>Mã số thuế: {company.taxId}</p>
        <p>Người đại diện: {company.representative}</p>
        <p>Địa chỉ: {company.address}</p>
        <p>Email: <a className="break-all text-indigo-600 underline dark:text-indigo-400" href={'mailto:' + company.email}>{company.email}</a></p>
        <p>Website: <a className="break-all text-indigo-600 underline dark:text-indigo-400" href={company.website}>vpndigital.io.vn</a></p>
      </section>
      <nav aria-label="Trang liên quan" className="flex flex-wrap gap-3 text-sm font-bold text-indigo-600 dark:text-indigo-400">
        {legalLinks.filter(({ to }) => to !== '/' + slug).map(({ to, label }) => (
          <Link key={to} to={to} className="hover:underline">{label}</Link>
        ))}
      </nav>
    </article>
  )
}
