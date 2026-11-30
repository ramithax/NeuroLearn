import React from 'react'

import {
  LogOut,
  LayoutDashboard,
  Home
} from 'lucide-react'

import { useAuth } from '../../context/AuthContext.jsx'

export const Navbar = ({
  onNavigate,
  currentPage
}) => {

  const {
    user,
    isAuthenticated,
    logout
  } = useAuth()

  const navigateToSection = (event, sectionId) => {
    if (currentPage === 'home') return
    event.preventDefault()
    onNavigate?.('home')
    requestAnimationFrame(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' })
    })
  }

  return (

    <nav className="bg-slate-950/80 backdrop-blur-md border-b border-slate-800/80 sticky top-0 z-50 transition-all">

      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">

        {/* Logo */}
        <div
          onClick={() => onNavigate?.('home')}
          className="flex items-center gap-2.5 cursor-pointer group"
          title="Go to Home"
        >

          <div className="relative w-9 h-9 flex items-center justify-center group-hover:scale-105 transition-transform">

            <img
              src="/logo.png"
              alt="NeuroLearn"
              className="w-9 h-9 object-contain drop-shadow-[0_0_12px_rgba(139,92,246,0.6)]"
            />

          </div>

          <div className="flex items-center gap-1.5">

            <span className="text-xl font-semibold text-white tracking-tight">
              Neuro
            </span>

            <span className="text-xl font-semibold bg-gradient-to-r from-sky-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
              Learn
            </span>

          </div>

        </div>

        {/* Navigation Links */}
        <div className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-400">

          <button
            onClick={() => onNavigate?.('home')}
            className={`hover:text-indigo-400 transition-colors cursor-pointer ${
              currentPage === 'home'
                ? 'text-indigo-400 font-semibold'
                : ''
            }`}
          >
            Home
          </button>

          <a
            href="#features"
            onClick={(e) => navigateToSection(e, 'features')}
            className="hover:text-indigo-400 transition-colors"
          >
            Features
          </a>

          <a
            href="#workflow"
            onClick={(e) => navigateToSection(e, 'workflow')}
            className="hover:text-indigo-400 transition-colors"
          >
            Subscriptions
          </a>

          {isAuthenticated ? (

            <button
              onClick={() =>
                onNavigate?.(
                  user?.role === 'teacher'
                    ? 'subjects'
                    : 'dashboard'
                )
              }
              className="hover:text-indigo-400 transition-colors cursor-pointer"
            >
              My Subjects
            </button>

          ) : (

            <a
              href="#categories"
              onClick={(e) => navigateToSection(e, 'categories')}
              className="hover:text-indigo-400 transition-colors"
            >
              Subjects
            </a>

          )}

          <a
            href="#faq"
            onClick={(e) => navigateToSection(e, 'faq')}
            className="hover:text-indigo-400 transition-colors"
          >
            FAQ
          </a>

        </div>

        {/* Authentication Section */}
        <div className="flex items-center gap-3">

          {isAuthenticated && user ? (

            <div className="flex items-center gap-3">

              {currentPage !== 'dashboard' ? (

                <button
                  onClick={() =>
                    onNavigate?.('dashboard')
                  }
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/25 transition-colors cursor-pointer"
                >

                  <LayoutDashboard className="w-3.5 h-3.5" />

                  <span>Dashboard</span>

                </button>

              ) : (

                <button
                  onClick={() =>
                    onNavigate?.('home')
                  }
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800 transition-colors cursor-pointer"
                >

                  <Home className="w-3.5 h-3.5" />

                  <span>Home</span>

                </button>

              )}

              {/* User Profile */}
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800">

                <div className="w-6 h-6 rounded-full bg-indigo-500/20 text-indigo-300 flex items-center justify-center text-[11px] font-semibold border border-indigo-500/30">

                  {user.full_name?.charAt(0).toUpperCase()}

                </div>

                <span className="text-xs font-medium text-slate-300 max-w-[120px] truncate">
                  {user.full_name}
                </span>

              </div>

              {/* Logout */}
              <button
                onClick={() => {
                  logout()
                  onNavigate?.('home')
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                title="Log out"
              >

                <LogOut className="w-3.5 h-3.5" />

                <span className="hidden sm:inline">
                  Logout
                </span>

              </button>

            </div>

          ) : (

            <div className="flex items-center gap-2">

              {/* Login Button */}
              <button
                onClick={() => onNavigate?.('login')}
                className={`px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  currentPage === 'login'
                    ? 'text-indigo-300 bg-indigo-500/15 border border-indigo-500/30 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900'
                }`}
              >
                Log In
              </button>

              {/* Register Button */}
              <button
                onClick={() => onNavigate?.('register')}
                className="px-4 py-2 rounded-full text-xs font-semibold transition-all shadow-md cursor-pointer bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white shadow-indigo-500/20"
              >
                Register
              </button>

            </div>

          )}

        </div>

      </div>

    </nav>

  )
}
