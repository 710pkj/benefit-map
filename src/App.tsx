import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom'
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

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <header className="border-b bg-white">
          <nav className="mx-auto flex max-w-4xl flex-wrap items-center gap-4 px-4 py-3">
            <span className="font-bold">유스핏</span>
            {NAV.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) => (isActive ? 'font-semibold text-blue-600' : 'text-slate-600')}
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </header>
        <main className="mx-auto max-w-4xl px-4 py-6">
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
      </div>
    </BrowserRouter>
  )
}
