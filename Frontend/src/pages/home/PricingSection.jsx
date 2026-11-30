import React, { useState } from 'react'

import {
  Sparkles,
  BookOpen,
  GraduationCap,
  CheckCircle2,
  ArrowRight,
  Zap,
  X
} from 'lucide-react'

import { useAuth } from '../../context/AuthContext.jsx'

const pricingPlans = {
  exam: [
    {
      name: 'Free Plan',
      audience: 'FOR INDIVIDUAL TEACHERS',
      price: '0',
      description:
        'Get started with creating and managing classroom assessments.',
      paid: false,
      features: [
        'Subject management',
        'Basic resource management',
        'Basic assessment creation',
        'Student answer review',
        'Basic results overview'
      ]
    },
    {
      name: 'Subscription Plan',
      audience: 'FOR EDUCATORS & INSTITUTIONS',
      price: '2,500',
      description:
        'Advanced AI-assisted assessment tools for educators and institutions.',
      paid: true,
      features: [
        'Everything in Free Plan',
        'AI-assisted question generation',
        'Custom assessment settings',
        'AI-assisted descriptive marking',
        'Advanced performance analytics',
        'Detailed assessment reports'
      ]
    }
  ],

  study: [
    {
      name: 'Free Plan',
      audience: 'FOR INDIVIDUAL STUDENTS',
      price: '0',
      description:
        'Perfect for students getting started with their exam preparation.',
      paid: false,
      features: [
        'Personal subject workspace',
        'PDF resource uploads',
        'Paste text resources',
        'Basic practice tools',
        'Basic learning feedback'
      ]
    },
    {
      name: 'Subscription Plan',
      audience: 'ADVANCED AI LEARNING TOOLS',
      price: '1,000',
      description:
        'Advanced AI-powered tools to supercharge your learning journey.',
      paid: true,
      features: [
        'Everything in Free Plan',
        'AI-generated model papers',
        'Adaptive difficulty settings',
        'Detailed diagnostic feedback',
        'Weak topic recommendations',
        'Advanced progress tracking'
      ]
    }
  ]
}

export const PricingSection = ({ onNavigate }) => {

  const { isAuthenticated } = useAuth()

  const [platform, setPlatform] = useState('study')
  const [selectedPlan, setSelectedPlan] = useState(null)

  const handlePlanClick = (plan) => {

    if (plan.paid) {
      setSelectedPlan(plan)
      return
    }

    onNavigate?.(
      isAuthenticated ? 'dashboard' : 'register'
    )
  }

  return (

    <section
      id="pricing"
      className="relative scroll-mt-16 overflow-hidden border-b border-slate-800/80 bg-slate-900/50 py-20 sm:py-24"
    >

      {/* Ambient Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >

        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-indigo-600/10 blur-[140px]" />

        <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-sky-500/5 blur-[140px]" />

        <div className="absolute bottom-20 left-10 h-72 w-72 rounded-full bg-purple-600/5 blur-[120px]" />

      </div>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">

        {/* Pricing Header */}
        <div className="mx-auto max-w-2xl space-y-4 text-center">

          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-4 py-1.5 text-xs font-semibold text-indigo-300">

            <Sparkles className="h-3.5 w-3.5 text-sky-400" />

            Flexible learning plans

          </div>

          <h2 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">

            Pricing

            <span className="bg-gradient-to-r from-sky-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
              .
            </span>

          </h2>

          <p className="text-sm leading-relaxed text-slate-400 sm:text-base">

            Choose the right plan for your classroom,
            institution or personal learning journey.

          </p>

        </div>

        {/* Platform Switch */}
        <div className="mt-9 flex justify-center">

          <div className="inline-flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-slate-700/70 bg-slate-950/80 p-1.5 shadow-xl sm:rounded-full">

            <button
              type="button"
              aria-pressed={platform === 'exam'}
              onClick={() => setPlatform('exam')}
              className={`flex items-center justify-center gap-2 rounded-full px-5 py-3 text-xs font-semibold transition-all duration-300 sm:text-sm ${
                platform === 'exam'
                  ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/30'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >

              <GraduationCap className="h-4 w-4" />

              Exam Platform

            </button>

            <button
              type="button"
              aria-pressed={platform === 'study'}
              onClick={() => setPlatform('study')}
              className={`flex items-center justify-center gap-2 rounded-full px-5 py-3 text-xs font-semibold transition-all duration-300 sm:text-sm ${
                platform === 'study'
                  ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/30'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >

              <BookOpen className="h-4 w-4" />

              Self Study Platform

            </button>

          </div>

        </div>

        {/* Platform Description */}
        <p className="mt-5 text-center text-xs text-slate-500">

          {platform === 'exam'
            ? 'Designed for teachers, educators and institutions.'
            : 'Designed for independent learners and students.'}

        </p>

        {/* Pricing Cards */}
        <div className="mx-auto mt-10 grid max-w-4xl items-stretch gap-6 md:grid-cols-2">

          {pricingPlans[platform].map((plan) => (

            <article
              key={`${platform}-${plan.name}`}
              className={`group relative flex flex-col overflow-hidden rounded-[28px] border p-7 transition-all duration-300 hover:-translate-y-1 sm:p-9 ${
                plan.paid
                  ? 'border-indigo-500/50 bg-gradient-to-br from-indigo-950/50 via-slate-900 to-purple-950/30 shadow-2xl shadow-indigo-950/40 hover:border-indigo-400/80'
                  : 'border-slate-800 bg-slate-900/80 shadow-xl hover:border-slate-600'
              }`}
            >

              {/* Premium Card Accent */}
              {plan.paid && (

                <>

                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-400 via-indigo-500 to-purple-500" />

                  <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-indigo-500/15 blur-3xl" />

                </>

              )}

              {/* Plan Icon */}
              <div className="relative mb-6 flex items-center justify-between">

                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl border transition-transform duration-300 group-hover:scale-110 ${
                    plan.paid
                      ? 'border-indigo-500/25 bg-indigo-500/15 text-indigo-300'
                      : 'border-sky-500/20 bg-sky-500/10 text-sky-300'
                  }`}
                >

                  {plan.paid ? (

                    <Sparkles className="h-7 w-7" />

                  ) : (

                    <Zap className="h-7 w-7" />

                  )}

                </div>

                {plan.paid && (

                  <span className="rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-300">

                    Advanced

                  </span>

                )}

              </div>

              {/* Plan Name */}
              <div className="relative space-y-2">

                <h3 className="text-2xl font-semibold tracking-tight text-white">

                  {plan.name}

                </h3>

                <p className="text-[10px] font-semibold tracking-widest text-sky-400">

                  {plan.audience}

                </p>

              </div>

              {/* Plan Price */}
              <div className="relative mt-7 flex flex-wrap items-baseline gap-1.5">

                <span className="text-sm font-semibold text-slate-300">

                  LKR

                </span>

                <span className="text-4xl font-bold tracking-tight text-white sm:text-5xl">

                  {plan.price}

                </span>

                <span className="text-sm text-slate-500">

                  / month

                </span>

              </div>

              <p className="mt-4 min-h-[48px] text-sm leading-relaxed text-slate-400">

                {plan.description}

              </p>

              {/* Features */}
              <div className="relative mb-8 mt-7 flex-1 space-y-4 border-t border-slate-800 pt-6">

                <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">

                  Planned features

                </p>

                {plan.features.map((feature) => (

                  <div
                    key={feature}
                    className="flex items-start gap-3"
                  >

                    <CheckCircle2
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        plan.paid
                          ? 'text-indigo-400'
                          : 'text-sky-400'
                      }`}
                    />

                    <span className="text-sm leading-relaxed text-slate-300">

                      {feature}

                    </span>

                  </div>

                ))}

              </div>

              {/* CTA Button */}
              <button
                type="button"
                onClick={() => handlePlanClick(plan)}
                className={`group/button relative flex w-full items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-semibold transition-all duration-300 ${
                  plan.paid
                    ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/25 hover:brightness-110'
                    : 'border border-slate-700 bg-slate-800/80 text-slate-100 hover:border-indigo-500/40 hover:bg-indigo-500/15'
                }`}
              >

                {plan.paid
                  ? 'Subscription Details'
                  : isAuthenticated
                    ? 'Go to Dashboard'
                    : 'Get Started Free'}

                <ArrowRight className="h-4 w-4 transition-transform group-hover/button:translate-x-1" />

              </button>

            </article>

          ))}

        </div>

        {/* Pricing Footer */}
        <div className="mt-9 space-y-2 text-center">

          <p className="text-xs text-slate-400">

            Start free and upgrade when advanced tools
            become available.

          </p>

          <p className="text-[11px] text-slate-500">

            Proposed pricing. Paid subscriptions and
            payment processing are coming soon.

          </p>

        </div>

      </div>

      {/* Subscription Information Dialog */}
      {selectedPlan && (

        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          onClick={() => setSelectedPlan(null)}
        >

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="subscription-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setSelectedPlan(null)
              }
            }}
            className="relative w-full max-w-md rounded-3xl border border-indigo-500/30 bg-slate-900 p-7 shadow-2xl"
          >

            <button
              type="button"
              autoFocus
              aria-label="Close subscription details"
              onClick={() => setSelectedPlan(null)}
              className="absolute right-4 top-4 rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            >

              <X className="h-5 w-5" />

            </button>

            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-500/25 bg-indigo-500/10 text-indigo-300">

              <Sparkles className="h-7 w-7" />

            </div>

            <h3
              id="subscription-title"
              className="text-2xl font-semibold text-white"
            >

              Coming soon

            </h3>

            <p className="mt-3 text-sm leading-relaxed text-slate-400">

              The {platform === 'exam'
                ? 'Exam Platform'
                : 'Self Study Platform'} subscription
              is planned for LKR {selectedPlan.price} per month.

              Advanced features and subscription payments
              are not available yet.

            </p>

            <button
              type="button"
              onClick={() => setSelectedPlan(null)}
              className="mt-6 w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-500"
            >

              Continue exploring

            </button>

          </div>

        </div>

      )}

    </section>

  )
}

export default PricingSection