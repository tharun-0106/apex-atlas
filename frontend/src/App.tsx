import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Calendar from './pages/Calendar'
import DriverProfile from './pages/DriverProfile'
import Drivers from './pages/Drivers'
import Home from './pages/Home'
import NotFound from './pages/NotFound'
import Standings from './pages/Standings'
import Tracks from './pages/Tracks'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        {/* Same element on both routes: the grid stays mounted under an open circuit */}
        <Route path="tracks" element={<Tracks />} />
        <Route path="tracks/:ref" element={<Tracks />} />
        <Route path="standings" element={<Standings />} />
        <Route path="calendar" element={<Calendar />} />
        <Route path="drivers" element={<Drivers />} />
        <Route path="drivers/:ref" element={<DriverProfile />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
