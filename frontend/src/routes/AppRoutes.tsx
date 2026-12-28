import { Suspense, lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
import { Loader2 } from 'lucide-react'

const HomePage = lazy(() => import('../pages/HomePage'))
const SobrePage = lazy(() => import('../pages/SobrePage'))
const LoginPage = lazy(() => import('../pages/auth/LoginPage'))
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage'))
const DashboardPage = lazy(() => import('../pages/dashboard/DashboardPage'))
const TransactionsPage = lazy(() => import('../pages/transactions/TransactionsPage'))
const CategoriesPage = lazy(() => import('../pages/categories/CategoriesPage'))
const CardsPage = lazy(() => import('../pages/cards/CardsPage'))
const ProfilePage = lazy(() => import('../pages/profile/ProfilePage'))
const AdminUsersPage = lazy(() => import('../pages/AdminUsersPage'))
const GoalsPage = lazy(() => import('../pages/goals/GoalsPage'))

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-400 dark:bg-slate-950">
      <Loader2 className="h-6 w-6 animate-spin" />
    </div>
  )
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/sobre" element={<SobrePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/transactions" element={<TransactionsPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/cards" element={<CardsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/admin/users" element={<AdminUsersPage />} />
        <Route path="/goals" element={<GoalsPage />} />
      </Routes>
    </Suspense>
  )
}
