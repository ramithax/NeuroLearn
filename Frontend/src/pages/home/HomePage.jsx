
import React, { useRef, useState } from 'react'
import './HomePagePolish.css'
import { motion, useScroll, useTransform } from 'motion/react'
import {
  Sparkles, ArrowRight, Search, BookOpen,
  CheckCircle2, FileText, Sliders, ChevronDown,
  Layers, Zap, FileCheck, Clock, Target,
  Upload, GraduationCap, X
} from 'lucide-react'

import DitherVeil from '../../components/common/DitherVeil.jsx'
import RotatingText from '../../components/common/RotatingText.jsx'
import DepthCarousel from '../../components/common/DepthCarousel.jsx'
import ReflectiveCard from '../../components/common/ReflectiveCard.jsx'
import { MockPaperLibrary } from './MockPaperLibrary.jsx'
import { mockPapers } from './mockPapers.js'
import { useAuth } from '../../context/AuthContext.jsx'

// Animated background stars
const FULL_PAGE_STARS = Array.from({ length: 140 }, (_, i) => ({
  id: i,
  top: `${(i * 37 + 11) % 96 + 2}%`,
  left: `${(i * 53 + 7) % 96 + 2}%`,
  size: i % 7 === 0 ? 3.5 : i % 2 === 0 ? 2.5 : 1.5,
  delay: `${((i * 0.37) % 4.5).toFixed(2)}s`,
  duration: `${(2 + (i % 5) * 0.6).toFixed(2)}s`,
  tone:
    i % 3 === 0
      ? 'bg-sky-300 shadow-[0_0_12px_rgba(125,211,252,0.9)]'
      : i % 3 === 1
        ? 'bg-blue-200 shadow-[0_0_10px_rgba(191,219,254,0.8)]'
        : 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.75)]'
}))

const FEATURE_ITEMS = [
  {
    src: '/features/ai-tutor.svg',
    alt: 'Expert AI Tutor',
    title: 'Expert AI Tutor',
    subtitle: 'Adaptive feedback'
  },
  {
    src: '/features/practice-gen.svg',
    alt: 'Practice Generation',
    title: '24/7 Practice Generation',
    subtitle: 'Instant test papers'
  },
  {
    src: '/features/resource-grounded.svg',
    alt: 'Resource Grounded',
    title: '100% Resource Grounded',
    subtitle: 'Page-level citations'
  },
  {
    src: '/features/weak-topics.svg',
    alt: 'Target Weak Topics',
    title: 'Target Weak Topics',
    subtitle: 'Mastery tracking'
  },
  {
    src: '/features/rubric-eval.svg',
    alt: 'Deterministic Evaluation',
    title: 'Deterministic Evaluation',
    subtitle: 'Criterion feedback'
  },
  {
    src: '/features/revision-schedule.svg',
    alt: 'Smart Revision',
    title: 'Smart Revision Scheduling',
    subtitle: 'Retention forecasting'
  }
]

const FEATURE_CAROUSEL_ITEMS = FEATURE_ITEMS.map(item => ({
  image: item.src,
  alt: item.alt
}))

const SUBJECTS = [
  {
    id: 'cs',
    title: 'Data Structures & Algorithms',
    code: 'CS-301',
    category: 'Computer Science',
    icon: Layers,
    image: '/subjects/cs.svg'
  },
  {
    id: 'bio',
    title: 'Cellular & Molecular Biology',
    code: 'BIO-202',
    category: 'Medicine & Biology',
    icon: BookOpen,
    image: '/subjects/bio.svg'
  },
  {
    id: 'math',
    title: 'Multivariable Calculus & Linear Algebra',
    code: 'MATH-102',
    category: 'Mathematics',
    icon: Target,
    image: '/subjects/math.svg'
  },
  {
    id: 'phys',
    title: 'Classical Mechanics & Thermodynamics',
    code: 'PHYS-210',
    category: 'Natural Sciences',
    icon: Zap,
    image: '/subjects/phys.svg'
  },
  {
    id: 'chem',
    title: 'Organic Chemistry Reactions',
    code: 'CHEM-304',
    category: 'Natural Sciences',
    icon: Sparkles,
    image: '/subjects/chem.svg'
  },
  {
    id: 'eng',
    title: 'Systems & Control Engineering',
    code: 'ENG-401',
    category: 'Engineering',
    icon: Sliders,
    image: '/subjects/eng.svg'
  }
]

const CATEGORIES = [
  'All Categories',
  'Computer Science',
  'Natural Sciences',
  'Medicine & Biology',
  'Mathematics',
  'Engineering'
]

const PRICING = {
  exam: [
    {
      name: 'Free Plan',
      price: '0',
      audience: 'For individual teachers',
      paid: false,
      description: 'Start creating and managing classroom assessments.',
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
      price: '2,500',
      audience: 'For educators & institutions',
      paid: true,
      description: 'Advanced AI-assisted assessment tools.',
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
      price: '0',
      audience: 'For individual students',
      paid: false,
      description: 'Start organizing your personal learning workspace.',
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
      price: '1,000',
      audience: 'Advanced AI learning tools',
      paid: true,
      description: 'Personalized AI-powered exam preparation.',
      features: [
        'Everything in Free Plan',
        'AI-generated model papers',
        'Adaptive difficulty',
        'Diagnostic feedback',
        'Weak topic recommendations',
        'Advanced progress tracking'
      ]
    }
  ]
}

const FAQS = [
  {
    q: 'How does NeuroLearn generate accurate questions?',
    a: 'NeuroLearn is designed to ground generated questions in uploaded materials and provide source references. Automated grounding and validation depend on the connected AI backend.'
  },
  {
    q: 'Can I upload PDFs and paste text?',
    a: 'Yes. Each subject has a resource workspace for uploading PDF documents and saving pasted text.'
  },
  {
    q: 'Can I try model papers?',
    a: 'Yes. The demo subject library includes sample model papers and MCQs.'
  },
  {
    q: 'Are paid subscriptions available?',
    a: 'The subscription plans are proposed. Payment processing and paid feature access have not been activated.'
  }
]

function HeroAIVisual() {
  return (
    <div
      className="
        relative flex min-w-0 items-center
        justify-center md:col-span-6
      "
    >
      {/* Ambient lighting surrounding the animation */}
      <div
        aria-hidden="true"
        className="
          pointer-events-none absolute
          left-1/2 top-1/2
          h-[75%] w-[75%]
          -translate-x-1/2 -translate-y-1/2
          rounded-full bg-blue-500/10
          blur-[100px]
        "
      />

      {/*
        Background fix:
        - Screen blending reduces visible dark pixels.
        - Radial masking fades the rectangle's edges.
        - DitherVeil remains animated.
      */}
      <div
        className="
          relative h-[400px] w-full
          max-w-lg overflow-hidden
          sm:h-[460px] md:h-[500px]
          md:max-w-none lg:h-[580px]
        "
        style={{
          mixBlendMode: 'screen',
          isolation: 'isolate',
          maskImage:
            'radial-gradient(ellipse 65% 78% at 50% 50%, black 40%, rgba(0,0,0,0.9) 52%, rgba(0,0,0,0.45) 68%, transparent 88%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 65% 78% at 50% 50%, black 40%, rgba(0,0,0,0.9) 52%, rgba(0,0,0,0.45) 68%, transparent 88%)'
        }}
      >
        <DitherVeil
          src="https://images.unsplash.com/photo-1737071371043-761e02b1ef95?q=80&w=1400&auto=format&fit=crop"
          pattern="noise"
          pixelSize={2}
          inkColor="#020617"
          paperColor="#e0f2fe"
          revealRadius={200}
          softness={0.6}
          linger={1}
          fit="contain"
          rimColor="#38bdf8"
          palette="duotone"
          levels={2}
          contrast={1.15}
          brightness={0}
          rim={0}
          reverse={false}
          wander={true}
          clickBurst={false}
          transparentBackground
        />
      </div>
    </div>
  )
}

export const HomePage = ({ onNavigate }) => {
  const { isAuthenticated } = useAuth()

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] =
    useState('All Categories')

  const [pricingPlatform, setPricingPlatform] =
    useState('study')
  const [pricingNotice, setPricingNotice] = useState('')
  const [mockSubject, setMockSubject] = useState(null)
  const [activeSubjectIdx, setActiveSubjectIdx] = useState(0)
  const [expandedFaq, setExpandedFaq] = useState(null)
  const [activePreviewTab, setActivePreviewTab] =
    useState('Overview')

  const heroRef = useRef(null)
  const featuresRef = useRef(null)
  const previewRef = useRef(null)

  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start']
  })

  const heroBlur = useTransform(
    heroScroll,
    [0, 0.65, 1],
    ['blur(0px)', 'blur(5px)', 'blur(14px)']
  )

  const { scrollYProgress: featuresScroll } = useScroll({
    target: featuresRef,
    offset: ['start end', 'end start']
  })

  const headerOpacity = useTransform(
    featuresScroll,
    [0, 0.2, 0.85, 1],
    [0.65, 1, 1, 0.7]
  )

  const { scrollYProgress: previewScroll } = useScroll({
    target: previewRef,
    offset: ['start end', 'end start']
  })

  const previewCardY = useTransform(
    previewScroll,
    [0, 0.45, 1],
    [24, 0, 0]
  )

  const openLearning = () =>
    onNavigate?.(isAuthenticated ? 'dashboard' : 'register')

  const filteredSubjects = SUBJECTS.filter(subject => {
    const categoryMatches =
      selectedCategory === 'All Categories' ||
      subject.category === selectedCategory

    const query = searchQuery.trim().toLowerCase()

    const searchMatches =
      !query ||
      subject.title.toLowerCase().includes(query) ||
      subject.code.toLowerCase().includes(query)

    return categoryMatches && searchMatches
  })

  const selectedSubject =
    filteredSubjects[
    Math.min(activeSubjectIdx, filteredSubjects.length - 1)
    ]

  const SubjectIcon = selectedSubject?.icon || Layers

  return (
    <div
      className="
        neuro-home relative min-h-screen overflow-x-clip
        bg-slate-950 font-sans text-slate-100
        selection:bg-indigo-500/30
        selection:text-indigo-200
      "
    >
      {/* FULL PAGE ANIMATED BACKGROUND */}
      <div
        aria-hidden="true"
        className="
          pointer-events-none fixed inset-0
          z-0 overflow-hidden bg-slate-950
        "
      >
        <div className="absolute -left-24 -top-32 h-[600px] w-[600px] rounded-full bg-blue-600/15 blur-[160px]" />
        <div className="absolute right-1/4 top-1/4 h-[550px] w-[550px] rounded-full bg-indigo-600/10 blur-[170px]" />
        <div className="absolute -right-12 top-1/3 h-[600px] w-[600px] rounded-full bg-sky-500/10 blur-[160px]" />

        {FULL_PAGE_STARS.map(star => (
          <span
            key={star.id}
            className={`absolute animate-star-twinkle rounded-full ${star.tone}`}
            style={{
              top: star.top,
              left: star.left,
              width: star.size,
              height: star.size,
              animationDelay: star.delay,
              animationDuration: star.duration
            }}
          />
        ))}
      </div>

      {/* HERO SECTION */}
      <section
        id="home"
        ref={heroRef}
        className="
          relative z-10 scroll-mt-16 overflow-hidden border-b
          border-slate-800/60 bg-transparent
          text-white
        "
      >
        <motion.div
          style={{ filter: heroBlur }}
          className="
            relative mx-auto w-full max-w-[1440px]
            px-5 py-12 sm:px-8 sm:py-16
            lg:px-12 lg:py-20
          "
        >
          <div
            className="
              grid grid-cols-1 items-center
              gap-10 md:grid-cols-12 md:gap-8 lg:gap-14
            "
          >
            {/* HERO TEXT */}
            <div className="min-w-0 space-y-6 text-left md:col-span-6 lg:pr-4">

              <div className="space-y-4">
                <h1
                  className="
                    text-4xl font-bold tracking-tight
                    text-white sm:text-5xl lg:text-6xl
                  "
                >
                  Neuro
                  <span
                    className="
                      bg-gradient-to-r from-sky-400
                      via-blue-400 to-indigo-400
                      bg-clip-text text-transparent
                    "
                  >
                    Learn
                  </span>
                </h1>

                <div className="flex min-h-12 flex-wrap items-center gap-x-2 gap-y-1 text-lg font-semibold sm:min-h-14 sm:text-xl lg:text-2xl">
                  <span className="text-slate-300">
                    Built for
                  </span>

                  <RotatingText
                    texts={[
                      'Adaptive AI Tutoring',
                      'Page-Cited Answers',
                      'Smart Model Papers',
                      'Targeted Mastery',
                      'Instant Exam Prep',
                      'Rubric Evaluation',
                      'Deep Concept Clarity',
                      'Personalized Revision'
                    ]}
                    effect="blur"
                    direction="up"
                    staggerDuration={0.02}
                    mainClassName="font-bold text-sky-300"
                    rotationInterval={2800}
                    splitBy="words"
                    blur={6}
                    auto
                    loop
                    pauseOnHover={false}
                  />
                </div>

                <div className="max-w-xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8">
                  <span>
                    Upload textbooks, syllabuses, and past papers.
                    Our AI agent constructs verified model papers
                    and delivers{' '}
                  </span>

                  <RotatingText
                    texts={[
                      'instant, page-cited explanations.',
                      'targeted weak-topic practice.',
                      'deterministic exam scoring.',
                      'personalized mastery insights.'
                    ]}
                    effect="blur"
                    direction="up"
                    splitBy="words"
                    staggerDuration={0.03}
                    rotationInterval={2700}
                    mainClassName="text-sky-300 font-semibold"
                    style={{ display: 'inline-flex' }}
                    auto
                    loop
                    pauseOnHover={false}
                  />
                </div>
              </div>

              {/* ACTION BUTTONS */}
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={openLearning}
                  className="
                    flex items-center gap-2 rounded-full
                    bg-gradient-to-r from-sky-500
                    via-blue-600 to-indigo-600
                    px-6 py-3 text-sm font-semibold
                    text-white shadow-lg shadow-blue-600/30
                    transition-all hover:scale-[1.02]
                  "
                >
                  {isAuthenticated
                    ? 'Go to Dashboard'
                    : 'Get Started Free'}

                  <ArrowRight className="h-4 w-4" />
                </button>

                <a
                  href="#preview"
                  className="
                    flex items-center gap-2 rounded-full
                    border border-slate-700 bg-slate-900/80
                    px-5 py-3 text-sm font-medium
                    text-slate-200 transition-all
                    hover:bg-slate-800
                  "
                >
                  <Sliders className="h-4 w-4 text-sky-400" />
                  Explore Dashboard
                </a>
              </div>

              {/* SUBJECT SEARCH */}
              <div
                className="
                  w-full max-w-xl rounded-2xl border border-slate-700
                  bg-slate-900/90 p-2.5 shadow-xl
                  backdrop-blur-md
                "
              >
                <div className="flex flex-col items-center gap-2 sm:flex-row">
                  <div className="relative w-full flex-1">
                    <Search
                      className="
                        absolute left-3.5 top-1/2 h-4 w-4
                        -translate-y-1/2 text-slate-400
                      "
                    />

                    <input
                      type="text"
                      placeholder="Search subjects or course codes..."
                      value={searchQuery}
                      onChange={e =>
                        setSearchQuery(e.target.value)
                      }
                      className="
                        w-full bg-transparent py-2 pl-9
                        pr-3 text-sm text-white
                        placeholder-slate-400 outline-none
                      "
                    />
                  </div>

                  <select
                    value={selectedCategory}
                    onChange={e => {
                      setSelectedCategory(e.target.value)
                      setActiveSubjectIdx(0)
                    }}
                    className="
                      w-full rounded-xl border border-slate-700
                      bg-slate-800 px-3 py-2 text-xs
                      text-white sm:w-auto
                    "
                  >
                    {CATEGORIES.map(category => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>

                  <a
                    href="#categories"
                    className="
                      w-full rounded-xl bg-blue-600
                      px-4 py-2 text-center text-xs
                      font-semibold text-white
                      hover:bg-blue-500 sm:w-auto
                    "
                  >
                    Search
                  </a>
                </div>
              </div>

            </div>

            {/* ANIMATED AI FACE - BLACK BACKGROUND FIX */}
            <div className="min-w-0 md:col-span-6">
              <HeroAIVisual />
            </div>
          </div>
        </motion.div>
      </section>

      {/* FEATURES CAROUSEL */}
      <section
        id="features"
        ref={featuresRef}
        className="
          relative z-10 scroll-mt-16 overflow-hidden
          border-b border-slate-900/60
          bg-transparent py-14 sm:py-20
        "
      >
        <div className="relative mx-auto max-w-[1720px] space-y-8 px-4 sm:space-y-10 sm:px-6 lg:px-10">
          <motion.div
            style={{
              opacity: headerOpacity
            }}
            className="relative z-20 mx-auto max-w-2xl space-y-2 text-center"
          >
            <span className="text-xs font-semibold uppercase tracking-widest text-sky-400">
              Platform Capabilities
            </span>

            <h2 className="text-3xl font-semibold text-white">
              Built for{' '}
              <span className="bg-gradient-to-r from-sky-400 to-indigo-400 bg-clip-text text-transparent">
                Smarter Mastery
              </span>
            </h2>

            <p className="text-sm text-slate-400">
              Explore NeuroLearn's adaptive learning tools.
            </p>
          </motion.div>

          <div className="relative z-10 mx-auto h-[420px] w-full max-w-[1600px] sm:h-[460px]">
            <DepthCarousel
              items={FEATURE_CAROUSEL_ITEMS}
              cardWidth={380}
              cardHeight={380}
              objectFit="cover"
              radius={22}
              depth={125}
              spread={220}
              tilt={12}
              tiltDirection="right"
              perspective={1400}
              visibleCards={2}
              falloff={0.18}
              blur={4.5}
              duration={850}
              ease="power3.inOut"
              symmetric
              autoplay={false}
              loop
              showControls
              showIndicators
            />
          </div>
        </div>
      </section>

      {/* EXAM AND SELF STUDY PLANS */}
      <section
        id="pricing"
        className="
          relative z-10 scroll-mt-16 overflow-hidden
          border-b border-slate-800/60
          bg-slate-950/40 py-16 backdrop-blur-sm
          md:py-24
        "
      >
        <span id="workflow" className="absolute top-0" />

        <div className="mx-auto max-w-5xl space-y-10 px-4 sm:px-6">
          <div className="space-y-3 text-center">
            <span className="text-xs font-semibold uppercase tracking-widest text-sky-400">
              Flexible Learning Plans
            </span>

            <h2 className="text-4xl font-semibold text-white">
              Find your{' '}
              <span className="bg-gradient-to-r from-sky-400 to-purple-400 bg-clip-text text-transparent">
                perfect plan.
              </span>
            </h2>

            <p className="text-sm text-slate-400">
              Choose the right tools for your classroom,
              institution or learning journey.
            </p>
          </div>

          <div className="flex justify-center">
            <div className="grid w-full max-w-md grid-cols-2 gap-1 rounded-full border border-slate-700 bg-slate-950 p-1.5">
              {[
                {
                  id: 'exam',
                  label: 'Exam Platform',
                  icon: FileCheck
                },
                {
                  id: 'study',
                  label: 'Self Study Platform',
                  icon: BookOpen
                }
              ].map(item => {
                const Icon = item.icon

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setPricingPlatform(item.id)
                      setPricingNotice('')
                    }}
                    className={`flex items-center justify-center gap-2 rounded-full px-3 py-3 text-xs font-semibold transition-all ${pricingPlatform === item.id
                      ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                      : 'text-slate-400 hover:bg-slate-800'
                      }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mx-auto grid max-w-3xl gap-5 md:grid-cols-2">
            {PRICING[pricingPlatform].map(plan => (
              <ReflectiveCard
                key={`${pricingPlatform}-${plan.name}`}
                theme="dark"
                webcam={false}
                tint={plan.paid ? '#818cf8' : '#7dd3fc'}
                metalness={plan.paid ? 1 : 0.85}
                roughness={plan.paid ? 0.28 : 0.35}
                blurStrength={6}
                shine={plan.paid ? 1.15 : 0.9}
                glare={plan.paid ? 0.6 : 0.45}
                grayscale={1}
                warp={0.6}
                warpScale={1}
                bevel={3}
                tiltStrength={10}
                radius={20}
                width="100%"
                height="100%"
                enableTilt
                intro
                className="h-full"
                style={{ minHeight: '460px' }}
              >
                <article className="flex h-full flex-col p-2">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="rounded-xl bg-indigo-500/15 p-3 text-indigo-300">
                      {plan.paid
                        ? <Sparkles className="h-5 w-5" />
                        : <Zap className="h-5 w-5" />}
                    </div>

                    {plan.paid && (
                      <span className="rounded-full bg-indigo-500/15 px-3 py-1 text-xs text-indigo-300">
                        Advanced
                      </span>
                    )}
                  </div>

                  <h3 className="text-xl font-semibold text-white">
                    {plan.name}
                  </h3>

                  <p className="mt-1 text-xs uppercase text-sky-400">
                    {plan.audience}
                  </p>

                  <div className="mt-5">
                    <span className="text-3xl font-bold text-white">
                      LKR {plan.price}
                    </span>

                    <span className="ml-2 text-sm text-slate-400">
                      / month
                    </span>
                  </div>

                  <p className="mt-4 text-sm text-slate-300">
                    {plan.description}
                  </p>

                  <div className="my-5 border-t border-white/10" />

                  <p className="mb-3 text-xs uppercase text-slate-400">
                    Planned features
                  </p>

                  <div className="mb-6 flex-1 space-y-3">
                    {plan.features.map(feature => (
                      <div
                        key={feature}
                        className="flex items-start gap-2 text-sm text-slate-200"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (plan.paid) {
                        setPricingNotice(
                          'Paid subscriptions are coming soon.'
                        )
                      } else {
                        openLearning()
                      }
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-3 text-sm font-semibold text-white hover:brightness-110"
                  >
                    {plan.paid
                      ? 'Subscription Details'
                      : isAuthenticated
                        ? 'Go to Dashboard'
                        : 'Get Started Free'}

                    <ArrowRight className="h-4 w-4" />
                  </button>
                </article>
              </ReflectiveCard>
            ))}
          </div>

          {pricingNotice && (
            <div className="flex items-center justify-between rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 text-sm text-indigo-200">
              {pricingNotice}

              <button
                type="button"
                onClick={() => setPricingNotice('')}
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <p className="text-center text-xs text-slate-500">
            Proposed pricing and features. Paid subscriptions
            are not yet available.
          </p>
        </div>
      </section>

      {/* DASHBOARD PREVIEW */}
      <section
        id="preview"
        ref={previewRef}
        className="relative z-10 scroll-mt-16 bg-transparent px-4 py-12"
      >
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="text-center">
            <span className="text-xs uppercase text-sky-400">
              Your learning, at a glance
            </span>

            <h2 className="mt-2 text-3xl font-semibold">
              Meet your smarter{' '}
              <span className="text-indigo-300">
                study companion.
              </span>
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              Prepare, practice and track your progress.
            </p>
          </div>

          <motion.div
            style={{ y: previewCardY }}
            className="overflow-hidden rounded-2xl border border-indigo-500/25 bg-slate-900 shadow-2xl"
          >
            <div className="flex items-center gap-2 border-b border-slate-800 p-3">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              <span className="h-2 w-2 rounded-full bg-emerald-400" />

              <span className="mx-auto text-xs text-slate-400">
                NeuroLearn · Dashboard preview
              </span>
            </div>

            <div className="grid lg:grid-cols-[190px_1fr]">
              <aside className="hidden space-y-3 border-r border-slate-800 bg-slate-950/50 p-4 lg:block">
                <h3 className="font-semibold text-indigo-300">
                  NeuroLearn
                </h3>

                {['Overview', 'My papers', 'Mock exams', 'Performance'].map(tab => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActivePreviewTab(tab)}
                    className={`block w-full rounded-lg p-3 text-left text-xs ${activePreviewTab === tab
                      ? 'bg-indigo-500/15 text-indigo-300'
                      : 'text-slate-400 hover:bg-slate-800'
                      }`}
                  >
                    {tab}
                  </button>
                ))}
              </aside>

              <div className="space-y-5 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-indigo-300">
                      Example Workspace · {activePreviewTab}
                    </p>

                    <h3 className="mt-1 text-xl font-semibold">
                      Welcome back, Alex
                    </h3>

                    <p className="text-xs text-slate-400">
                      Every practice brings you closer to mastery.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={openLearning}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    {isAuthenticated
                      ? 'Open Dashboard'
                      : 'Explore NeuroLearn'}
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    [FileText, 'Total papers', '24', '#a78bfa'],
                    [Target, 'Average score', '84%', '#38bdf8'],
                    [Clock, 'Practice time', '12.8h', '#fbbf24']
                  ].map(([Icon, label, value, color]) => (
                    <motion.div
                      key={label}
                      whileHover={{ y: -3 }}
                      className="rounded-xl border border-slate-800 bg-slate-950/50 p-4"
                    >
                      <Icon
                        className="h-5 w-5"
                        style={{ color }}
                      />

                      <p className="mt-3 text-xs text-slate-400">
                        {label}
                      </p>

                      <p className="mt-1 text-2xl font-semibold">
                        {value}
                      </p>
                    </motion.div>
                  ))}
                </div>

                <div className="grid gap-4 xl:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
                    <h4 className="font-semibold">
                      Performance overview
                    </h4>

                    <p className="text-xs text-slate-400">
                      Example results over six weeks
                    </p>

                    <svg
                      viewBox="0 0 340 180"
                      className="mt-4 w-full"
                      role="img"
                      aria-label="Illustrative rising performance chart"
                    >
                      <defs>
                        <linearGradient
                          id="previewFill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0"
                            stopColor="#818cf8"
                            stopOpacity=".35"
                          />
                          <stop
                            offset="1"
                            stopColor="#818cf8"
                            stopOpacity="0"
                          />
                        </linearGradient>
                      </defs>

                      <path
                        d="M25 125 C65 110 90 117 115 95 S165 85 195 65 S250 70 280 35 L330 25 L330 155 L25 155Z"
                        fill="url(#previewFill)"
                      />

                      <motion.path
                        initial={{ pathLength: 0 }}
                        whileInView={{ pathLength: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 1.4 }}
                        d="M25 125 C65 110 90 117 115 95 S165 85 195 65 S250 70 280 35 L330 25"
                        stroke="#818cf8"
                        strokeWidth="3"
                        fill="none"
                      />
                    </svg>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
                    <h4 className="font-semibold">
                      Recent practice
                    </h4>

                    {[
                      ['Physics', 'Mechanics', '88%'],
                      ['Biology', 'Cell structures', '82%'],
                      ['Chemistry', 'Organic reactions', '76%']
                    ].map(([name, topic, score]) => (
                      <div
                        key={name}
                        className="flex items-center justify-between border-b border-slate-800 py-4"
                      >
                        <div>
                          <p className="text-sm font-medium">
                            {name}
                          </p>

                          <p className="text-xs text-slate-400">
                            {topic}
                          </p>
                        </div>

                        <span className="text-sm text-emerald-300">
                          {score}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-slate-500">
                  Illustrative dashboard with sample statistics.
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* SUBJECTS AND MOCK PAPER LIBRARY */}
      <section
        id="categories"
        className="relative z-10 scroll-mt-16 border-b border-slate-800/60 bg-transparent py-16"
      >
        <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase text-sky-400">
                Curriculum Catalog
              </span>

              <h2 className="mt-2 text-3xl font-semibold text-white">
                Explore Subjects & Question Banks
              </h2>
            </div>

            <span className="text-xs text-slate-400">
              Showing {filteredSubjects.length} of {SUBJECTS.length}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map(category => (
              <button
                key={category}
                type="button"
                onClick={() => {
                  setSelectedCategory(category)
                  setActiveSubjectIdx(0)
                }}
                className={`rounded-full border px-4 py-2 text-xs font-semibold transition-all ${selectedCategory === category
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                  }`}
              >
                {category}
              </button>
            ))}
          </div>

          {filteredSubjects.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center">
              <p>No matching subjects found.</p>

              <button
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  setSelectedCategory('All Categories')
                }}
                className="mt-4 text-sm text-sky-400"
              >
                Show all subjects
              </button>
            </div>
          ) : (
            <div className="grid items-center gap-6 lg:grid-cols-12">
              <div className="relative h-[380px] lg:col-span-7">
                <DepthCarousel
                  key={filteredSubjects.map(s => s.id).join('-')}
                  items={filteredSubjects.map(s => ({
                    image: s.image,
                    alt: `${s.code} - ${s.title}`
                  }))}
                  depth={180}
                  spread={72}
                  tilt={22}
                  tiltDirection="right"
                  perspective={1400}
                  visibleCards={4}
                  falloff={0.2}
                  blur={6}
                  autoplay={false}
                  loop
                  cardWidth={240}
                  cardHeight={304}
                  radius={16}
                  tint="#020617"
                  duration={700}
                  ease="power3.out"
                  showControls
                  showIndicators
                  onChange={index => setActiveSubjectIdx(index)}
                />
              </div>

              {selectedSubject && (
                <div className="lg:col-span-5">
                  <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
                    <div className="flex items-center justify-between">
                      <div className="rounded-xl bg-slate-800 p-3 text-sky-400">
                        <SubjectIcon className="h-5 w-5" />
                      </div>

                      <span className="rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1 text-xs text-sky-300">
                        Demo Library
                      </span>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400">
                        {selectedSubject.code}
                      </p>

                      <h3 className="mt-2 text-xl font-semibold">
                        {selectedSubject.title}
                      </h3>

                      <p className="mt-1 text-sm text-slate-400">
                        {selectedSubject.category}
                      </p>
                    </div>

                    <div className="space-y-2 border-t border-slate-800 pt-4">
                      <p className="flex items-center gap-2 text-sm text-slate-300">
                        <FileText className="h-4 w-4 text-sky-400" />
                        {mockPapers[selectedSubject.id]?.length || 0} sample papers
                      </p>

                      <p className="flex items-center gap-2 text-sm text-slate-300">
                        <CheckCircle2 className="h-4 w-4 text-sky-400" />
                        {(
                          mockPapers[selectedSubject.id] || []
                        ).reduce(
                          (total, paper) =>
                            total + paper.questions.length,
                          0
                        )} sample questions
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setMockSubject(selectedSubject)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:brightness-110"
                    >
                      Explore Model Papers
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* FAQ */}
      <section
        id="faq"
        className="relative z-10 scroll-mt-16 bg-transparent py-16"
      >
        <div className="mx-auto max-w-3xl space-y-8 px-4">
          <div className="space-y-2 text-center">
            <span className="text-xs font-semibold uppercase text-sky-400">
              Frequently Asked Questions
            </span>

            <h2 className="text-3xl font-semibold">
              Questions & Answers
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/50"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedFaq(
                      expandedFaq === index ? null : index
                    )
                  }
                  className="flex w-full items-center justify-between gap-4 p-5 text-left"
                >
                  <span className="text-sm font-semibold">
                    {faq.q}
                  </span>

                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${expandedFaq === index ? 'rotate-180' : ''
                      }`}
                  />
                </button>

                {expandedFaq === index && (
                  <div className="border-t border-slate-800 p-5 text-sm leading-relaxed text-slate-400">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BOTTOM CTA */}
      <section className="relative z-10 border-y border-slate-800 bg-gradient-to-r from-indigo-950/50 via-slate-900/50 to-purple-950/50 py-16">
        <div className="mx-auto max-w-4xl space-y-5 px-4 text-center">
          <Sparkles className="mx-auto h-7 w-7 text-indigo-300" />

          <h2 className="text-3xl font-semibold">
            Start Generating Grounded Model Papers Today
          </h2>

          <p className="text-sm text-slate-400">
            Build your learning workspace and practice with
            materials relevant to your subjects.
          </p>

          <button
            type="button"
            onClick={openLearning}
            className="rounded-full bg-gradient-to-r from-blue-600 to-violet-600 px-8 py-3.5 text-sm font-semibold text-white hover:brightness-110"
          >
            {isAuthenticated
              ? 'Go to Dashboard'
              : 'Create Free Student Account'}
          </button>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="relative z-10 border-t border-slate-900 bg-slate-950/70 py-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 px-4">
          <div className="flex items-center gap-2">
            <img
              src="/logo.png"
              alt="NeuroLearn"
              className="h-7 w-7 object-contain"
            />

            <span className="font-semibold text-white">
              NeuroLearn
            </span>

            <span className="text-xs text-slate-500">
              AI Adaptive Learning MVP
            </span>
          </div>

          <div className="flex flex-wrap gap-5 text-xs text-slate-400">
            <a href="#features" className="hover:text-white">
              Features
            </a>

            <a href="#pricing" className="hover:text-white">
              Plans
            </a>

            <a href="#preview" className="hover:text-white">
              Preview
            </a>

            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => onNavigate?.('dashboard')}
                className="text-sky-400"
              >
                Dashboard
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate?.('login')}
                >
                  Log In
                </button>

                <button
                  type="button"
                  onClick={openLearning}
                  className="text-sky-400"
                >
                  Register
                </button>
              </>
            )}
          </div>
        </div>
      </footer>

      {/* MODEL PAPER LIBRARY */}
      {mockSubject && (
        <MockPaperLibrary
          key={mockSubject.id}
          subject={mockSubject}
          onClose={() => setMockSubject(null)}
        />
      )}
    </div>
  )
}

export default HomePage
