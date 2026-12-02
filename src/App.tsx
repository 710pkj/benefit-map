import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router-dom'
import Benefits from './pages/Benefits'
import Bookmarks from './pages/Bookmarks'
import Events from './pages/Events'
import Home from './pages/Home'
import PolicyDetail from './pages/PolicyDetail'
import Profile from './pages/Profile'
import Search from './pages/Search'

const NAV = [
  ['/', '홈'],
  ['/benefits', '맞춤 혜택'],
  ['/policies', '정책 검색'],
  ['/events', '축제·행사'],
  ['/bookmarks', '북마크'],
  ['/profile', '내 프로필'],
] as const

function Logo() {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="유스핏 홈">
      <span className="grid h-8 w-8 place-items-center rounded-xl bg-ink text-sm font-black text-white">
        Y<span className="text-accent-400">.</span>
      </span>
      <span className="text-lg font-extrabold tracking-tight text-ink">유스핏</span>
    </Link>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center gap-6 px-4 py-3">
            <Logo />
            <nav className="-mx-1 flex flex-1 gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
              {NAV.map(([to, label]) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    `shrink-0 rounded-full px-3 py-1.5 text-sm transition ${
                      isActive ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-ink'
                    }`
                  }
                >
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/benefits" element={<Benefits />} />
            <Route path="/policies" element={<Search />} />
            <Route path="/events" element={<Events />} />
            <Route path="/policies/:id" element={<PolicyDetail />} />
            <Route path="/bookmarks" element={<Bookmarks />} />
            <Route path="/profile" element={<Profile />} />
          </Routes>
        </main>
        <footer className="border-t border-slate-200/70 bg-white">
          <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <p>
              <span className="font-bold text-ink">유스핏</span> · 청년이 받을 수 있는 혜택을 먼저 찾아 드려요
            </p>
            <p>데이터: 행정안전부 공공서비스(혜택) · 한국관광공사 TourAPI · 울산청년정책플랫폼 · 최종 자격은 공식 공고로 확인하세요</p>
          </div>
        </footer>
      </div>
    </BrowserRouter>
  )
}
