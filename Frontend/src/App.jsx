import React, { useState, useEffect } from 'react'

import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import { Navbar } from './components/common/Navbar.jsx'
import { Toaster } from './components/ui/sonner.jsx'
import { ConfirmProvider } from './components/ui/confirm-dialog.jsx'

import { HomePage } from './pages/home/HomePage.jsx'
import { RegisterPage } from './pages/auth/RegisterPage.jsx'
import { LoginPage } from './pages/auth/LoginPage.jsx'

import { DashboardPage } from './pages/dashboard/DashboardPage.jsx'
import { TeacherDashboardPage } from './pages/dashboard/TeacherDashboardPage.jsx'

import { SubjectsPage } from './pages/subjects/SubjectsPage.jsx'
import { SubjectWorkspacePage } from './pages/subjects/SubjectWorkspacePage.jsx'
import { CompanionScreen } from './pages/companion/CompanionScreen.jsx'

const AppContent = () => {

  const { user, isAuthenticated, isLoading } = useAuth()

  const [currentPage, setCurrentPage] = useState(null)
  const [selectedSubject, setSelectedSubject] = useState(null)

  // Handle initial page and authentication changes
  useEffect(() => {

    if (isLoading) return

    if (!isAuthenticated) {
      setSelectedSubject(null)
    }

    setCurrentPage((previousPage) => {

      if (previousPage === null) {
        return isAuthenticated ? 'dashboard' : 'home'
      }

      if (
        isAuthenticated &&
        ['login', 'register'].includes(previousPage)
      ) {
        return 'dashboard'
      }

      if (
        !isAuthenticated &&
        ['dashboard', 'subjects', 'subject-workspace', 'companion']
          .includes(previousPage)
      ) {
        return 'login'
      }

      return previousPage

    })

  }, [isAuthenticated, isLoading, user?.id])

  // Navigate between pages
  const navigate = (page) => {

    setSelectedSubject(null)

    if (
      isAuthenticated &&
      ['login', 'register'].includes(page)
    ) {

      setCurrentPage('dashboard')

    } else if (
      !isAuthenticated &&
      ['dashboard', 'subjects', 'subject-workspace', 'companion']
        .includes(page)
    ) {

      setCurrentPage('login')

    } else {

      setCurrentPage(page)

    }

    window.scrollTo({
      top: 0,
      behavior: 'instant'
    })
  }

  // Open individual subject workspace
  const openSubject = (subject) => {

    if (!isAuthenticated) {
      setCurrentPage('login')
      return
    }

    setSelectedSubject(subject)
    setCurrentPage('subject-workspace')

    window.scrollTo({
      top: 0,
      behavior: 'instant'
    })
  }

  // Loading Screen
  if (isLoading || currentPage === null) {

    return (

      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">

        <div className="flex flex-col items-center gap-3">

          <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />

          <span className="text-sm font-medium text-slate-400">
            Loading NeuroLearn...
          </span>

        </div>

      </div>

    )
  }

  // Determine the page to display
  const renderPage = () => {

    // Authenticated users cannot access login/register
    if (
      isAuthenticated &&
      ['login', 'register'].includes(currentPage)
    ) {

      return user?.role === 'teacher' ? (

        <TeacherDashboardPage
          onNavigate={navigate}
        />

      ) : (

        <DashboardPage
          onNavigate={navigate}
          onOpenSubject={openSubject}
        />

      )
    }

    // Protect private pages
    if (
      !isAuthenticated &&
      ['dashboard', 'subjects', 'subject-workspace']
        .includes(currentPage)
    ) {

      return (

        <LoginPage
          onSwitchToRegister={() => navigate('register')}
          onSuccess={() => setCurrentPage('dashboard')}
        />

      )
    }

    switch (currentPage) {

      // Home Page
      case 'home':

        return (

          <HomePage
            onNavigate={navigate}
            isAuthenticated={isAuthenticated}
            user={user}
          />

        )

      // Dashboard
      case 'dashboard':

        return user?.role === 'teacher' ? (

          <TeacherDashboardPage
            onNavigate={navigate}
          />

        ) : (

          <DashboardPage
            onNavigate={navigate}
            onOpenSubject={openSubject}
          />

        )

      // Subject Management
      case 'subjects':

        return (

          <SubjectsPage
            onNavigate={navigate}
            onOpenSubject={openSubject}
          />

        )

      // Individual Subject Workspace
      case 'subject-workspace':

        if (!selectedSubject) {

          return (

            <div className="min-h-screen flex items-center justify-center">

              <button
                type="button"
                onClick={() => navigate('dashboard')}
                className="rounded-xl bg-indigo-600 px-5 py-3 text-white hover:bg-indigo-500"
              >
                Back to Dashboard
              </button>

            </div>

          )

        }

        return (

          <SubjectWorkspacePage
            key={`${user?.id}-${selectedSubject.id}`}
            subject={selectedSubject}
            onBack={() => navigate('dashboard')}
          />

        )

      case 'companion':
        return <CompanionScreen onBack={() => navigate('dashboard')} />

      // Login Page — Guests only
      case 'login':

        return (

          <LoginPage
            onSwitchToRegister={() => navigate('register')}
            onSuccess={() => setCurrentPage('dashboard')}
          />

        )

      // Register Page — Guests only
      case 'register':

        return (

          <RegisterPage
            onSwitchToLogin={() => navigate('login')}
            onSuccess={() => setCurrentPage('dashboard')}
          />

        )

      // Default Page
      default:

        return (

          <HomePage
            onNavigate={navigate}
            isAuthenticated={isAuthenticated}
            user={user}
          />

        )
    }
  }

  return (

    <div className="min-h-screen bg-slate-950 text-slate-100 antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
      <Toaster />

      <Navbar
        onNavigate={navigate}
        currentPage={currentPage}
      />

      <main>
        {renderPage()}
      </main>

    </div>

  )
}

function App() {

  return (

    <AuthProvider>
      <ConfirmProvider>
        <AppContent />
      </ConfirmProvider>
    </AuthProvider>

  )
}

export default App
