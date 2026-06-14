import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import LoginPage    from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import Layout       from './components/Layout'
import DashboardPage from './pages/DashboardPage'
import ProjectsPage  from './pages/ProjectsPage'
import RatingPage    from './pages/RatingPage'
import ProfilePage   from './pages/ProfilePage'
import GradebookPage from './pages/GradebookPage'
import AdminPage     from './pages/AdminPage'
import SearchPage          from './pages/SearchPage'
import ProjectExchangePage from './pages/ProjectExchangePage'
import MapPage       from './pages/MapPage'
import CalendarPage  from './pages/CalendarPage'
import SeasonsPage   from './pages/SeasonsPage'
import AnalyticsPage from './pages/AnalyticsPage'
import ThanksPage         from './pages/ThanksPage'
import VolunteerHoursPage from './pages/VolunteerHoursPage'
import HoursAdminPage        from './pages/HoursAdminPage'

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { token } = useAuth()
  return token ? <>{children}</> : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login"    element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard"          element={<DashboardPage />} />
        <Route path="projects"           element={<ProjectsPage />} />
        <Route path="rating"             element={<RatingPage />} />
        <Route path="profile/:userId?"   element={<ProfilePage />} />
        <Route path="gradebook/:userId?" element={<GradebookPage />} />
        <Route path="admin"              element={<AdminPage />} />
        <Route path="search"             element={<SearchPage />} />
        <Route path="exchange"           element={<ProjectExchangePage />} />
        <Route path="map"                element={<MapPage />} />
        <Route path="calendar"           element={<CalendarPage />} />
        <Route path="seasons"            element={<SeasonsPage />} />
        <Route path="analytics"          element={<AnalyticsPage />} />
        <Route path="thanks"             element={<ThanksPage />} />
        <Route path="hours"             element={<VolunteerHoursPage />} />
        <Route path="hours/admin"        element={<HoursAdminPage />} />
      </Route>
    </Routes>
  )
}
