import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import { LoadingState } from './components/States'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ComingSoonPage from './pages/ComingSoonPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingState message="Restoring your session..." />
      </div>
    )
  }
  if (!user) {
    return <Navigate to="/login" replace />
  }
  return <Layout>{children}</Layout>
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingState message="Loading..." />
      </div>
    )
  }
  if (user) {
    return <Navigate to="/dashboard" replace />
  }
  return children
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <RegisterPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <ComingSoonPage title="My Dashboard" description="Building in M5/M6." />
                </ProtectedRoute>
              }
            />
            <Route
              path="/planner"
              element={
                <ProtectedRoute>
                  <ComingSoonPage title="Study Planner" description="Building in M3." />
                </ProtectedRoute>
              }
            />
            <Route
              path="/placement"
              element={
                <ProtectedRoute>
                  <ComingSoonPage title="Placement Prep" description="Building in M4." />
                </ProtectedRoute>
              }
            />
            <Route
              path="/learning"
              element={
                <ProtectedRoute>
                  <ComingSoonPage title="AI Learning" description="Building in M2." />
                </ProtectedRoute>
              }
            />
            <Route
              path="/progress"
              element={
                <ProtectedRoute>
                  <ComingSoonPage title="My Progress" description="Building in M6." />
                </ProtectedRoute>
              }
            />
            <Route
              path="/coding-practice"
              element={
                <ProtectedRoute>
                  <ComingSoonPage
                    title="Coding Practice (Coding Mentor Agent)"
                    description="Drop-in Coding Mentor agent for DSA drills, code reviews, and complexity analysis is coming soon."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/career-guidance"
              element={
                <ProtectedRoute>
                  <ComingSoonPage
                    title="Career Guidance Agent"
                    description="Personalized career pathing, role comparisons, and higher-studies advising is coming soon."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/opportunities"
              element={
                <ProtectedRoute>
                  <ComingSoonPage
                    title="Opportunity Finder Agent"
                    description="Curated internships, hackathons, and scholarship matching is coming soon."
                  />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
