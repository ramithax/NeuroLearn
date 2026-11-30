import React, { useState } from 'react'

import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  UserPlus,
  Loader2,
  GraduationCap,
  BookOpen,
  Sparkles
} from 'lucide-react'

import { useAuth } from '../../context/AuthContext.jsx'

export const RegisterPage = ({
  onSwitchToLogin,
  onSuccess
}) => {

  const { register } = useAuth()

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'student'
  })

  const [showPassword, setShowPassword] = useState(false)

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false)

  const [isLoading, setIsLoading] = useState(false)

  const [error, setError] = useState('')

  // Handle input changes
  const handleChange = (event) => {

    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value
    }))

    setError('')
  }

  // Handle account role selection
  const selectRole = (role) => {

    setForm((previous) => ({
      ...previous,
      role
    }))

    setError('')
  }

  // Handle registration
  const handleSubmit = async (event) => {

    event.preventDefault()

    if (isLoading) return

    setError('')

    // Validate full name
    if (form.full_name.trim().length < 2) {

      setError('Please enter your full name.')

      return
    }

    // Validate password length
    if (form.password.length < 8) {

      setError(
        'Password must contain at least 8 characters.'
      )

      return
    }

    // Validate password confirmation
    if (form.password !== form.confirmPassword) {

      setError('Passwords do not match.')

      return
    }

    setIsLoading(true)

    try {

      // Send registration data to backend
      await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role
      })

      onSuccess?.()

    } catch (err) {

      setError(
        err.message ||
        'Registration failed. Please try again.'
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

      {/* Registration Card */}
      <div className="relative w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl backdrop-blur-xl sm:p-8">

        {/* Logo */}
        <div className="mb-5 flex justify-center">

          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-500/10">

            <img
              src="/logo.png"
              alt="NeuroLearn"
              className="h-12 w-12 object-contain"
            />

          </div>

        </div>

        {/* Header */}
        <div className="mb-7 text-center">

          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-300">

            <Sparkles className="h-3.5 w-3.5" />

            Start Learning Smarter

          </div>

          <h1 className="text-3xl font-semibold tracking-tight text-white">
            Create an account
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Join Neuro Learn and start your learning journey.
          </p>

        </div>

        {/* Registration Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5"
        >

          {/* Role Selection */}
          <div>

            <label className="mb-3 block text-sm font-medium text-slate-300">
              Select account type
            </label>

            <div className="grid grid-cols-2 gap-3">

              {/* Student Role */}
              <button
                type="button"
                disabled={isLoading}
                onClick={() => selectRole('student')}
                aria-pressed={form.role === 'student'}
                className={`rounded-2xl border p-4 text-left transition ${
                  form.role === 'student'
                    ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/30'
                    : 'border-slate-700 bg-slate-950 hover:border-slate-500'
                }`}
              >

                <GraduationCap
                  className={`mb-2 h-6 w-6 ${
                    form.role === 'student'
                      ? 'text-indigo-400'
                      : 'text-slate-400'
                  }`}
                />

                <h3 className="text-sm font-semibold text-white">
                  Student
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Learn, practice and generate AI exams.
                </p>

              </button>

              {/* Teacher Role */}
              <button
                type="button"
                disabled={isLoading}
                onClick={() => selectRole('teacher')}
                aria-pressed={form.role === 'teacher'}
                className={`rounded-2xl border p-4 text-left transition ${
                  form.role === 'teacher'
                    ? 'border-sky-500 bg-sky-500/10 ring-1 ring-sky-500/30'
                    : 'border-slate-700 bg-slate-950 hover:border-slate-500'
                }`}
              >

                <BookOpen
                  className={`mb-2 h-6 w-6 ${
                    form.role === 'teacher'
                      ? 'text-sky-400'
                      : 'text-slate-400'
                  }`}
                />

                <h3 className="text-sm font-semibold text-white">
                  Teacher
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Manage learning materials and assessments.
                </p>

              </button>

            </div>

          </div>

          {/* Full Name */}
          <div>

            <label
              htmlFor="full_name"
              className="mb-2 block text-sm font-medium text-slate-300"
            >
              Full name
            </label>

            <div className="relative">

              <User className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />

              <input
                id="full_name"
                name="full_name"
                type="text"
                value={form.full_name}
                onChange={handleChange}
                placeholder="Enter your full name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={100}
                disabled={isLoading}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />

            </div>

          </div>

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
                placeholder="At least 8 characters"
                autoComplete="new-password"
                required
                minLength={8}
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

          {/* Confirm Password */}
          <div>

            <label
              htmlFor="confirmPassword"
              className="mb-2 block text-sm font-medium text-slate-300"
            >
              Confirm password
            </label>

            <div className="relative">

              <Lock className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />

              <input
                id="confirmPassword"
                name="confirmPassword"
                type={
                  showConfirmPassword
                    ? 'text'
                    : 'password'
                }
                value={form.confirmPassword}
                onChange={handleChange}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                required
                disabled={isLoading}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pl-11 pr-12 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />

              <button
                type="button"
                onClick={() =>
                  setShowConfirmPassword(
                    (previous) => !previous
                  )
                }
                aria-label={
                  showConfirmPassword
                    ? 'Hide confirmation password'
                    : 'Show confirmation password'
                }
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-white"
              >

                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}

              </button>

            </div>

            {form.confirmPassword &&
              form.password !== form.confirmPassword && (

                <p className="mt-2 text-xs text-rose-400">
                  Passwords do not match.
                </p>

              )}

            {form.confirmPassword &&
              form.password === form.confirmPassword && (

                <p className="mt-2 text-xs text-emerald-400">
                  Passwords match.
                </p>

              )}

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

          {/* Register Button */}
          <button
            type="submit"
            disabled={
              isLoading ||
              form.password !== form.confirmPassword
            }
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:from-blue-500 hover:via-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
          >

            {isLoading ? (

              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating account...
              </>

            ) : (

              <>
                <UserPlus className="h-4 w-4" />
                Create Account
              </>

            )}

          </button>

        </form>

        {/* Divider */}
        <div className="my-6 h-px bg-slate-800" />

        {/* Login Link */}
        <p className="text-center text-sm text-slate-400">

          Already have an account?

          {' '}

          <button
            type="button"
            onClick={onSwitchToLogin}
            disabled={isLoading}
            className="font-semibold text-indigo-400 transition hover:text-indigo-300"
          >
            Sign in
          </button>

        </p>

      </div>

    </div>

  )
}

export default RegisterPage