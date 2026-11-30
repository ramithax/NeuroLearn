import React, { useState } from 'react'

import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  Loader2,
  Sparkles,
  GraduationCap,
  BookOpen
} from 'lucide-react'

import { useAuth } from '../../context/AuthContext.jsx'

export const LoginPage = ({
  onSwitchToRegister,
  onSuccess
}) => {

  const { login } = useAuth()

  const [form, setForm] = useState({
    email: '',
    password: ''
  })

  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const demoAccounts = [
    {
      label: 'Student demo',
      Icon: BookOpen,
      email: import.meta.env.VITE_DEMO_STUDENT_EMAIL || 'student2@neurolearn.demo',
      password: import.meta.env.VITE_DEMO_STUDENT_PASSWORD || 'DemoStudent123!'
    },
    {
      label: 'Teacher demo',
      Icon: GraduationCap,
      email: import.meta.env.VITE_DEMO_TEACHER_EMAIL || 'teacher2@neurolearn.demo',
      password: import.meta.env.VITE_DEMO_TEACHER_PASSWORD || 'DemoTeacher123!'
    }
  ]

  const useDemoAccount = (account) => {
    setForm({ email: account.email, password: account.password })
    setError('')
  }

  // Handle input changes
  const handleChange = (event) => {

    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value
    }))

    setError('')
  }

  // Handle login
  const handleSubmit = async (event) => {

    event.preventDefault()

    if (isLoading) return

    setError('')
    setIsLoading(true)

    try {

      await login({
        email: form.email.trim(),
        password: form.password
      })

      onSuccess?.()

    } catch (err) {

      setError(
        err.message || 'Login failed. Please try again.'
      )

    } finally {

      setIsLoading(false)

    }
  }

  return (

    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden bg-slate-950 px-4 py-12 text-slate-100 flex items-center justify-center">

      {/* Background Effects */}
      <div className="pointer-events-none absolute -top-40 -left-40 h-96 w-96 rounded-full bg-indigo-600/10 blur-3xl" />

      <div className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-sky-600/10 blur-3xl" />

      {/* Login Card */}
      <div className="relative w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl backdrop-blur-xl sm:p-8">

        {/* Logo */}
        <div className="mb-6 flex justify-center">

          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-500/10">

            <img
              src="/logo.png"
              alt="NeuroLearn"
              className="h-12 w-12 object-contain"
            />

          </div>

        </div>

        {/* Header */}
        <div className="mb-8 text-center">

          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-300">

            <Sparkles className="h-3.5 w-3.5" />

            AI-Powered Learning

          </div>

          <h1 className="text-3xl font-semibold tracking-tight text-white">
            Welcome back
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Sign in to continue your Neuro Learn journey.
          </p>

        </div>

        {/* Demo accounts */}
        <section
          aria-label="Demo accounts"
          className="mb-6 rounded-2xl border border-slate-700/80 bg-slate-950/60 p-4"
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-white">Try a demo account</h2>
            <span className="text-xs text-slate-500">Click to fill the form</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {demoAccounts.map(({ label, Icon, email, password }) => (
              <div
                key={label}
                className="rounded-xl border border-slate-800 bg-slate-900/80 p-3"
              >
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-indigo-300">
                  <Icon className="h-4 w-4" />
                  {label}
                </div>
                <p className="break-all text-xs text-slate-300">{email}</p>
                <p className="mt-1 font-mono text-xs text-slate-400">{password}</p>
                <button
                  type="button"
                  onClick={() => useDemoAccount({ email, password })}
                  disabled={isLoading}
                  className="mt-3 w-full rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/20 disabled:opacity-50"
                >
                  Use {label.toLowerCase()}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Login Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5"
        >

          {/* Email */}
          <div>

            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-slate-300"
            >
              Email address
            </label>

            <div className="relative">

              <Mail className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />

              <input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="Enter your email"
                autoComplete="email"
                required
                disabled={isLoading}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />

            </div>

          </div>

          {/* Password */}
          <div>

            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium text-slate-300"
            >
              Password
            </label>

            <div className="relative">

              <Lock className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />

              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={handleChange}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                disabled={isLoading}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pl-11 pr-12 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />

              <button
                type="button"
                onClick={() =>
                  setShowPassword((previous) => !previous)
                }
                aria-label={
                  showPassword
                    ? 'Hide password'
                    : 'Show password'
                }
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-white"
              >

                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}

              </button>

            </div>

          </div>

          {/* Error Message */}
          {error && (

            <div
              role="alert"
              className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
            >
              {error}
            </div>

          )}

          {/* Login Button */}
          <button
            type="submit"
            disabled={isLoading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:from-blue-500 hover:via-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
          >

            {isLoading ? (

              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in...
              </>

            ) : (

              <>
                <LogIn className="h-4 w-4" />
                Sign In
              </>

            )}

          </button>

        </form>

        {/* Divider */}
        <div className="my-6 h-px bg-slate-800" />

        {/* Registration Link */}
        <p className="text-center text-sm text-slate-400">

          Don't have an account?

          {' '}

          <button
            type="button"
            onClick={onSwitchToRegister}
            disabled={isLoading}
            className="font-semibold text-indigo-400 transition hover:text-indigo-300"
          >
            Create an account
          </button>

        </p>

      </div>

    </div>

  )
}

export default LoginPage
