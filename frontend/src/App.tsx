import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute'
import { useAuth } from './context/useAuth'
import { AdminPage } from './pages/AdminPage'
import { EventDetailPage } from './pages/EventDetailPage'
import { EventsPage } from './pages/EventsPage'
import { HomePage } from './pages/HomePage'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { MyBookingsPage } from './pages/MyBookingsPage'
import { RegisterPage } from './pages/RegisterPage'

/** The root address shows a different page to someone logged in and someone who is not. */
function HomeRoute() {
  const { user } = useAuth()
  return user ? <HomePage /> : <LandingPage />
}

/** Opened from a search or a category with filters in the address; a new address starts the page afresh. */
function EventsRoute() {
  const { search } = useLocation()
  return <EventsPage key={search} />
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<AppLayout />}>
        <Route index element={<HomeRoute />} />
        <Route element={<ProtectedRoute />}>
          <Route path="events" element={<EventsRoute />} />
          <Route path="events/:id" element={<EventDetailPage />} />
          <Route path="bookings" element={<MyBookingsPage />} />
        </Route>
        <Route element={<ProtectedRoute requireAdmin />}>
          <Route path="admin" element={<AdminPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
