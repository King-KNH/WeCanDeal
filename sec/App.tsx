import { Navigate, Route, Routes, useLocation } from 'react-router'
import { useCallback, useEffect } from 'react'
import { useStore } from './store/store'
import { ClassicNav, RadialNav, TopBar } from './components/nav'
import { Splash } from './components/splash'
import { Toast } from './components/toast'
import Home from './screens/home'
import Search from './screens/search'
import ListingScreen from './screens/listing'
import Pay from './screens/pay'
import Deals from './screens/deals'
import Deal from './screens/deal'
import ShopScreen from './screens/shop'
import MyShop from './screens/myshop'
import Sell from './screens/sell'
import Admin from './screens/admin'
import { Favorites, Legal, Login, Notifications, Profile } from './screens/account'

const SPLASH_FLAG = 'wecandeal-splash'

export default function App() {
  const { state, dispatch } = useStore()
  const loc = useLocation()
  const done = useCallback(() => {
    try { sessionStorage.setItem(SPLASH_FLAG, '1') } catch { /* ignoré */ }
    dispatch({ type: 'seenSplash' })
  }, [dispatch])

  // Au retour dans la même session, on saute l'animation (version raccourcie).
  useEffect(() => {
    let seen = false
    try { seen = sessionStorage.getItem(SPLASH_FLAG) === '1' } catch { /* ignoré */ }
    if (seen && !state.seenSplash) dispatch({ type: 'seenSplash' })
  }, [dispatch, state.seenSplash])

  const s = state.settings
  useEffect(() => {
    document.documentElement.lang = s.lang
    document.documentElement.classList.toggle('calm', s.economy || s.reducedMotion)
  }, [s.lang, s.economy, s.reducedMotion])

  return (
    <div className="app">
      {!state.seenSplash && <Splash onDone={done} />}
      <TopBar />
      <main key={loc.pathname} className="page">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/l/:id" element={<ListingScreen />} />
          <Route path="/sell" element={<Sell />} />
          <Route path="/pay" element={<Pay />} />
          <Route path="/deals" element={<Deals />} />
          <Route path="/deal/:id" element={<Deal />} />
          <Route path="/shop/:slug" element={<ShopScreen />} />
          <Route path="/seller/:id" element={<ShopScreen />} />
          <Route path="/myshop" element={<MyShop />} />
          <Route path="/me" element={<Profile />} />
          <Route path="/login" element={<Login />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/legal" element={<Legal />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {s.classicNav ? <ClassicNav /> : <RadialNav />}
      <Toast />
    </div>
  )
}
