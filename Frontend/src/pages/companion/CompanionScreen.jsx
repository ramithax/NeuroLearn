import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, AudioLines, BrainCircuit, Check,
  Clock3, Headphones, LoaderCircle, MessageSquare, Mic, Plus, Send,
  ShieldCheck, Sparkles, Target, Trash2, Volume2, VolumeX, X,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../../services/api.js'
import { WavesShaderBackground } from '../../components/common/WavesShaderBackground.jsx'

const timeLabel = (value) => new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

function Avatar({ active = false }) {
  return <div className={`relative grid h-14 w-14 place-items-center rounded-2xl border bg-gradient-to-br from-cyan-400/20 to-indigo-500/25 text-cyan-100 ${active ? 'border-cyan-300/50 shadow-[0_0_32px_rgba(34,211,238,.2)]' : 'border-white/10'}`}>
    <BrainCircuit size={30} strokeWidth={1.5} />
    <span className={`absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-slate-950 ${active ? 'bg-emerald-400' : 'bg-slate-500'}`} />
  </div>
}

function FocusTimer({ sessionId }) {
  const [mode, setMode] = useState('25/5')
  const [custom, setCustom] = useState(30)
  const [remaining, setRemaining] = useState(25 * 60)
  const [phase, setPhase] = useState('focus')
  const [running, setRunning] = useState(false)
  const [sound, setSound] = useState('off')
  const [volume, setVolume] = useState(25)
  const [focusId, setFocusId] = useState(null)
  const audioRef = useRef(null)
  const length = mode === 'custom' ? custom : mode === '50/10' ? 50 : 25
  const breakLength = mode === '50/10' ? 10 : mode === 'custom' ? Math.max(1, Math.round(length / 5)) : 5
  const phaseMinutes = phase === 'break' ? breakLength : length
  useEffect(() => { setPhase('focus'); setRemaining(length * 60); setFocusId(null) }, [length])
  useEffect(() => {
    if (!running) return undefined
    if (remaining <= 0) {
      const next = phase === 'focus' ? 'break' : 'focus'
      if (focusId) {
        api.finishFocusSession(focusId, { completed_minutes: phaseMinutes }).catch(() => {})
        setFocusId(null)
      }
      setRunning(false); setPhase(next); setRemaining((next === 'break' ? breakLength : length) * 60)
      return undefined
    }
    const id = window.setTimeout(() => setRemaining((value) => value - 1), 1000)
    return () => window.clearTimeout(id)
  }, [running, remaining, phase, breakLength, length, focusId, phaseMinutes])
  useEffect(() => {
    if (sound === 'off') { audioRef.current?.stop(); audioRef.current = null; return }
    const AudioContextImpl = window.AudioContext || window.webkitAudioContext
    if (!AudioContextImpl) return
    const context = new AudioContextImpl()
    let stopped = false
    const stopAudio = () => {
      if (stopped) return
      stopped = true
      if (context.state !== 'closed') context.close().catch(() => {})
    }
    const gain = context.createGain(); gain.gain.value = volume / 100 * 0.22; gain.connect(context.destination)
    if (sound === 'tones') {
      const filter = context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900
      gain.disconnect(); gain.connect(filter); filter.connect(context.destination)
      const oscillators = [130.81, 164.81, 196, 261.63].map((frequency, index) => {
        const oscillator = context.createOscillator(); const voiceGain = context.createGain()
        oscillator.type = 'sine'; oscillator.frequency.value = frequency
        voiceGain.gain.value = [0.23, 0.16, 0.13, 0.08][index]
        oscillator.connect(voiceGain); voiceGain.connect(gain); oscillator.start(); return oscillator
      })
      audioRef.current = { stop: stopAudio, gain }
      return stopAudio
    }
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
    const channel = buffer.getChannelData(0)
    for (let i = 0; i < channel.length; i += 1) channel[i] = (Math.random() * 2 - 1) * 0.35
    const source = context.createBufferSource(); source.buffer = buffer; source.loop = true
    const filter = context.createBiquadFilter()
    filter.type = sound === 'rain' ? 'lowpass' : 'highpass'; filter.frequency.value = sound === 'rain' ? 1100 : 2400
    source.connect(filter); filter.connect(gain); source.start()
    audioRef.current = { stop: stopAudio, gain }
    return stopAudio
  }, [sound])
  useEffect(() => { if (audioRef.current?.gain) audioRef.current.gain.gain.value = volume / 100 * 0.22 }, [volume])
  const start = async () => {
    if (!running && !focusId) {
      try { const row = await api.startFocusSession({ session_id: sessionId || 'standalone', mode: phase, planned_minutes: phaseMinutes }); setFocusId(row.id) } catch {}
    }
    setRunning((value) => !value)
  }
  const reset = async () => {
    setRunning(false)
    if (focusId) { try { await api.finishFocusSession(focusId, { completed_minutes: Math.max(0, (phase === 'break' ? length : phaseMinutes) - Math.ceil(remaining / 60)) }) } catch {} }
    setFocusId(null); setPhase('focus'); setRemaining(length * 60)
  }
  return <div className="rounded-2xl border border-white/[.08] bg-slate-950/60 p-4">
    <div className="mb-4 flex items-center justify-between"><h3 className="flex items-center gap-2 text-sm font-semibold text-white"><Clock3 size={16} className="text-cyan-300" /> Focus mode</h3><span className="text-[11px] text-slate-500">timer stays on this device</span></div>
    <div className="flex items-center justify-center py-2"><div className="grid h-32 w-32 place-items-center rounded-full border-[5px] border-cyan-400/30 bg-cyan-300/[.04] shadow-[inset_0_0_35px_rgba(34,211,238,.07)]"><div className="text-center"><div className="font-mono text-3xl font-semibold tracking-tight text-white">{String(Math.floor(remaining / 60)).padStart(2, '0')}:{String(remaining % 60).padStart(2, '0')}</div><div className="mt-1 text-[10px] uppercase tracking-[.18em] text-slate-500">{running ? `${phase} time` : `${phase} · ready`}</div></div></div></div>
    <div className="mt-4 flex gap-2">
      {['25/5', '50/10', 'custom'].map((item) => <button key={item} onClick={() => { void reset(); setMode(item); setRunning(false) }} className={`flex-1 rounded-lg border px-2 py-2 text-xs ${mode === item ? 'border-cyan-400/40 bg-cyan-400/10 text-cyan-100' : 'border-white/10 text-slate-400'}`}>{item === 'custom' ? 'Custom' : item.replace('/', ' / ')}</button>)}
    </div>
    {mode === 'custom' && <label className="mt-3 block text-xs text-slate-400">Minutes <input type="number" min="1" max="180" value={custom} onChange={(event) => setCustom(Math.min(180, Math.max(1, Number(event.target.value) || 1)))} className="ml-2 w-20 rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-white" /></label>}
    <div className="mt-3 flex gap-2"><button onClick={start} className="flex-1 rounded-lg bg-gradient-to-r from-cyan-600 to-indigo-600 px-3 py-2.5 text-sm font-semibold text-white">{running ? 'Pause timer' : `Start ${phase}`}</button><button onClick={reset} aria-label="Reset timer" className="rounded-lg border border-white/10 px-3 text-slate-300"><X size={16} /></button></div>
    <div className="mt-4 border-t border-white/[.07] pt-3"><div className="mb-2 flex items-center justify-between text-xs"><span className="text-slate-400">Focus audio · generated locally</span><Headphones size={14} className="text-slate-500" /></div><div className="flex gap-2"><select value={sound} onChange={(event) => setSound(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-white/10 bg-slate-900 px-2 py-2 text-xs text-slate-200"><option value="off">Off</option><option value="tones">Soft ambient tones</option><option value="rain">Rain-like noise</option><option value="white">White noise</option></select><button aria-label="Toggle focus audio" onClick={() => setSound(sound === 'off' ? 'rain' : 'off')} className="rounded-lg border border-white/10 px-3 text-slate-300">{sound === 'off' ? <VolumeX size={15} /> : <Volume2 size={15} />}</button></div>{sound !== 'off' && <input aria-label="Focus audio volume" className="mt-3 w-full accent-cyan-400" type="range" min="0" max="70" value={volume} onChange={(event) => setVolume(Number(event.target.value))} />}<p className="mt-2 text-[10px] leading-4 text-slate-500">Synthetic tones/noise, created on this device. No third-party track is streamed.</p></div>
  </div>
}

export function CompanionScreen({ onBack }) {
  const [profile, setProfile] = useState(null)
  const [session, setSession] = useState(null)
  const [messages, setMessages] = useState([])
  const [summaries, setSummaries] = useState([])
  const [text, setText] = useState('')
  const messageInputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState(false)
  const [voiceState, setVoiceState] = useState('disconnected')
  const [showSummaries, setShowSummaries] = useState(false)
  const [sidebarTab, setSidebarTab] = useState('study')
  const [mobileView, setMobileView] = useState('chat')
  const [showGoalModal, setShowGoalModal] = useState(false)
  const [goalTitle, setGoalTitle] = useState('')
  const [savingGoal, setSavingGoal] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deletingMemory, setDeletingMemory] = useState(false)
  const [showVoiceConsentModal, setShowVoiceConsentModal] = useState(false)
  const [savingVoiceConsent, setSavingVoiceConsent] = useState(false)
  const [memoryDraft, setMemoryDraft] = useState('')
  const [memoryCategory, setMemoryCategory] = useState('note')
  const [savingMemory, setSavingMemory] = useState(false)
  const goalInputRef = useRef(null)
  const scrollRef = useRef(null)
  const sessionRef = useRef(null)
  const recorderRef = useRef(null)
  const mediaStreamRef = useRef(null)
  const recordingChunksRef = useRef([])
  const voiceDraftRef = useRef(false)
  const audioCtxRef = useRef(null)
  const meterRafRef = useRef(0)
  const haloRef = useRef(null)
  const ringRef = useRef(null)
  const coreRef = useRef(null)
  const [voiceDetected, setVoiceDetected] = useState(false)

  const stopVoiceMeter = useCallback(() => {
    if (meterRafRef.current) {
      window.cancelAnimationFrame(meterRafRef.current)
      meterRafRef.current = 0
    }
    if (audioCtxRef.current) {
      if (audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {})
      }
      audioCtxRef.current = null
    }
    setVoiceDetected(false)
  }, [])

  const closeVoice = useCallback(() => {
    stopVoiceMeter()
    const recorder = recorderRef.current
    if (recorder) { recorder.onstop = null; try { if (recorder.state !== 'inactive') recorder.stop() } catch { /* Already stopped. */ } }
    recorderRef.current = null
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop())
    mediaStreamRef.current = null
    recordingChunksRef.current = []
    setVoiceState('disconnected')
  }, [stopVoiceMeter])

  const startSession = useCallback(async () => {
    setBusy(true)
    try {
      const [profileData, summaryData] = await Promise.all([api.getCompanionProfile(), api.listCompanionSummaries()])
      const next = await api.createCompanionSession({ subject_id: profileData.subjects?.[0]?.id || null })
      setSession(next); sessionRef.current = next
      setProfile(profileData); setSummaries(summaryData)
      const prior = await api.getCompanionMessages(next.id)
      setMessages(prior)
    } catch (cause) { toast.error(cause.message || 'Could not start your learning session.') }
    finally { setBusy(false) }
  }, [])
  useEffect(() => { startSession(); return () => closeVoice() }, [startSession, closeVoice])
  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }) }, [messages, sending])
  useEffect(() => { sessionRef.current = session }, [session])

  const disconnect = async () => {
    closeVoice()
    if (session?.id) {
      try { await api.endCompanionSession(session.id) } catch (cause) { toast.error(cause.message || 'Could not end session.') }
    }
    onBack?.()
  }
  const sendMessage = async (content, channel = 'text') => {
    content = content.trim()
    if (!content || !session?.id || sending) return
    setText(''); setSending(true)
    voiceDraftRef.current = false
    const optimistic = { id: `pending-${Date.now()}`, role: 'user', content, created_at: new Date().toISOString() }
    setMessages((rows) => [...rows, optimistic])
    try {
      const result = await api.sendCompanionMessage(session.id, { content, channel })
      setMessages((rows) => [
        ...rows.filter((row) => row.id !== optimistic.id),
        { ...result.user_message, role: 'user' },
        { ...result.assistant_message, role: 'assistant', memories_saved: result.memories_saved || [] },
      ])
      if (result.memories_saved?.length) {
        setProfile((current) => {
          if (!current) return current
          const existing = (current.memories || []).filter(
            (item) => !result.memories_saved.some((saved) => saved.id === item.id)
          )
          return { ...current, memories: [...result.memories_saved, ...existing] }
        })
      }
      if (result.sources?.length) toast.info(`Grounded in your saved material: ${result.sources.map((item) => `${item.document}, p. ${item.page}`).join(' · ')}`)
    } catch (cause) {
      if (channel === 'voice') voiceDraftRef.current = true
      setMessages((rows) => rows.filter((row) => row.id !== optimistic.id)); setText(content); toast.error(cause.message || 'Message could not be sent.')
    } finally { setSending(false) }
  }
  const connectVoice = async (bypassConsentCheck = false) => {
    if (!bypassConsentCheck && !profile?.privacy?.voice_enabled) {
      setShowVoiceConsentModal(true)
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      toast.error('Audio recording is not supported in this browser. Try a current version of Chrome or Edge.'); return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      mediaStreamRef.current = stream
      const preferredType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, preferredType ? { mimeType: preferredType } : undefined)
      recorderRef.current = recorder
      recordingChunksRef.current = []
      recorder.ondataavailable = (event) => { if (event.data.size) recordingChunksRef.current.push(event.data) }
      recorder.onerror = () => { closeVoice(); toast.error('The microphone recording failed. Please try again.') }
      recorder.onstop = async () => {
        stopVoiceMeter()
        stream.getTracks().forEach((track) => track.stop())
        mediaStreamRef.current = null
        recorderRef.current = null
        const clip = new Blob(recordingChunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        recordingChunksRef.current = []
        if (!clip.size) { setVoiceState('disconnected'); toast.error('No audio was captured. Try recording again.'); return }
        setVoiceState('transcribing')
        try {
          const result = await api.transcribeCompanionAudio(sessionRef.current.id, clip)
          setText((current) => current.trim() ? `${current.trim()} ${result.text}` : result.text)
          voiceDraftRef.current = true
          window.requestAnimationFrame(() => messageInputRef.current?.focus())
        } catch (cause) { toast.error(cause.message || 'Whisper could not transcribe this recording.') }
        finally { setVoiceState('disconnected') }
      }
      recorder.start(500)
      setVoiceState('recording')

      // Live microphone amplitude detector for the circular voice orb
      const AudioContextImpl = window.AudioContext || window.webkitAudioContext
      if (AudioContextImpl) {
        try {
          const audioCtx = new AudioContextImpl()
          if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {})
          }
          const source = audioCtx.createMediaStreamSource(stream)
          const analyser = audioCtx.createAnalyser()
          analyser.fftSize = 256
          analyser.smoothingTimeConstant = 0.72
          source.connect(analyser)
          audioCtxRef.current = audioCtx
          const data = new Uint8Array(analyser.fftSize)
          let smoothLevel = 0
          let activeHoldUntil = 0

          const sample = (now) => {
            if (!audioCtxRef.current) return
            analyser.getByteTimeDomainData(data)
            let sumSquares = 0
            for (let i = 0; i < data.length; i += 1) {
              const centered = (data[i] - 128) / 128
              sumSquares += centered * centered
            }
            const rms = Math.sqrt(sumSquares / data.length)
            const target = Math.min(1, rms * 4.5)
            smoothLevel += (target - smoothLevel) * 0.28

            if (haloRef.current) {
              haloRef.current.style.transform = `scale(${(1 + smoothLevel * 0.65).toFixed(3)})`
              haloRef.current.style.opacity = (0.25 + smoothLevel * 0.65).toFixed(3)
            }
            if (ringRef.current) {
              ringRef.current.style.transform = `scale(${(1 + smoothLevel * 0.35).toFixed(3)})`
            }
            if (coreRef.current) {
              coreRef.current.style.transform = `scale(${(1 + smoothLevel * 0.12).toFixed(3)})`
            }

            if (target > 0.08) {
              activeHoldUntil = now + 260
            }
            const detected = now < activeHoldUntil
            setVoiceDetected((prev) => (prev === detected ? prev : detected))

            meterRafRef.current = window.requestAnimationFrame(sample)
          }
          meterRafRef.current = window.requestAnimationFrame(sample)
        } catch {
          /* Fallback to static recording indicator if AudioContext fails */
        }
      }

      messageInputRef.current?.focus()
    } catch (cause) {
      closeVoice()
      toast.error(cause.name === 'NotAllowedError'
        ? 'Microphone access was blocked. Allow microphone access in your browser and try again.'
        : cause.message || 'Could not start recording. Check microphone permission and try again.')
    }
  }
  const stopVoiceRecording = () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }
  const updateConsent = async (field, value) => {
    try {
      const saved = await api.updateCompanionPreferences({ [field]: value })
      setProfile((current) => ({
        ...current,
        ...saved,
        privacy: {
          ...(current?.privacy || {}),
          ...(saved?.privacy || {}),
        },
      }))
      if (field === 'voice_enabled' && !value) closeVoice()
      return saved
    } catch (cause) {
      toast.error(cause.message || 'Could not save this setting.')
      return null
    }
  }

  const enableVoiceAndRecord = async () => {
    if (savingVoiceConsent) return
    setSavingVoiceConsent(true)
    const saved = await updateConsent('voice_enabled', true)
    setSavingVoiceConsent(false)
    if (saved) {
      setShowVoiceConsentModal(false)
      await connectVoice(true)
    }
  }
  useEffect(() => {
    if (showGoalModal) {
      window.requestAnimationFrame(() => goalInputRef.current?.focus())
    }
  }, [showGoalModal])

  const openGoalModal = () => {
    setGoalTitle('')
    setShowGoalModal(true)
  }

  const closeGoalModal = () => {
    if (savingGoal) return
    setShowGoalModal(false)
    setGoalTitle('')
  }

  const submitGoal = async (event) => {
    event.preventDefault()
    const trimmed = goalTitle.trim()
    if (!trimmed || savingGoal) return
    setSavingGoal(true)
    try {
      await api.createCompanionGoal({ title: trimmed })
      setProfile(await api.getCompanionProfile())
      setShowGoalModal(false)
      setGoalTitle('')
      toast.success('Learning goal added.')
    } catch (cause) {
      toast.error(cause.message || 'Could not save the goal.')
    } finally {
      setSavingGoal(false)
    }
  }

  const confirmDeleteMemory = async () => {
    if (deletingMemory) return
    setDeletingMemory(true)
    try {
      await api.deleteCompanionHistory()
      setMessages([])
      setSummaries([])
      setProfile(null)
      setShowDeleteConfirm(false)
      closeVoice()
      toast.success('Companion history deleted.')
      onBack?.()
    } catch (cause) {
      toast.error(cause.message || 'Could not delete companion memory.')
    } finally {
      setDeletingMemory(false)
    }
  }
  const greeting = messages.length === 0
  const voiceStatus = { disconnected: 'Voice off', recording: 'Recording · stop to transcribe', transcribing: 'Transcribing with Whisper…' }[voiceState]
  const completeGoal = async (goal) => {
    try { await api.updateCompanionGoal(goal.id, { is_active: false }); setProfile(await api.getCompanionProfile()); toast.success('Goal marked complete.') }
    catch (cause) { toast.error(cause.message || 'Could not update this goal.') }
  }
  const chooseSubject = async (subjectId) => {
    if (!session?.id) return
    try {
      const updated = await api.updateCompanionSession(session.id, { subject_id: subjectId || null })
      setSession((current) => ({ ...current, subject_id: updated.subject_id }))
    } catch (cause) { toast.error(cause.message || 'Could not change the learning subject.') }
  }
  const askAboutTopic = (item) => {
    setShowSummaries(false)
    setMobileView('chat')
    setText(`Help me practice ${item.topic}${item.subject ? ` in ${item.subject}` : ''}.`)
    window.requestAnimationFrame(() => messageInputRef.current?.focus())
  }

  const addMemory = async (event) => {
    event.preventDefault()
    const trimmed = memoryDraft.trim()
    if (trimmed.length < 2 || savingMemory) return
    setSavingMemory(true)
    try {
      const created = await api.createCompanionMemory({
        content: trimmed,
        category: memoryCategory,
        subject_id: session?.subject_id || null,
      })
      setProfile((current) => {
        if (!current) return current
        const rest = (current.memories || []).filter((item) => item.id !== created.id)
        return { ...current, memories: [created, ...rest] }
      })
      setMemoryDraft('')
      toast.success('Memory saved.')
    } catch (cause) {
      toast.error(cause.message || 'Could not save this memory.')
    } finally {
      setSavingMemory(false)
    }
  }

  const removeMemory = async (memoryId) => {
    try {
      await api.deleteCompanionMemory(memoryId)
      setProfile((current) => {
        if (!current) return current
        return { ...current, memories: (current.memories || []).filter((item) => item.id !== memoryId) }
      })
      toast.success('Memory deleted.')
    } catch (cause) {
      toast.error(cause.message || 'Could not delete this memory.')
    }
  }

  const sidebarTabs = [
    { id: 'study', label: 'Study', icon: Target },
    { id: 'focus', label: 'Focus', icon: Clock3 },
    { id: 'memory', label: 'Memory', icon: BrainCircuit },
    { id: 'privacy', label: 'Privacy', icon: ShieldCheck },
  ]

  const activeGoalsCount = profile?.preferences?.goals?.length || 0
  const activeMemoriesCount = profile?.memories?.length || 0

  return <div className="relative flex h-[calc(100dvh-65px)] flex-col overflow-hidden bg-[#050a1a] text-slate-100">
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_12%_8%,rgba(34,211,238,.09),transparent_30%),radial-gradient(ellipse_at_90%_82%,rgba(99,102,241,.12),transparent_32%)]" />
    <div className="relative mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 flex-col px-3 py-3 sm:px-6 lg:px-8 lg:py-4">
      <div className="mb-3 flex shrink-0 items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to dashboard"
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/65 px-3 py-2 text-xs font-medium text-slate-200 backdrop-blur-xl hover:bg-white/5"
        >
          <ArrowLeft size={16} />
          <span>Back</span>
        </button>
        <button type="button" onClick={disconnect} className="rounded-xl border border-rose-400/20 bg-rose-400/5 px-3 py-2 text-xs font-medium text-rose-200 hover:bg-rose-400/10">
          Disconnect
        </button>
      </div>

      {/* Mobile / tablet view switcher */}
      <div className="mb-3 grid shrink-0 grid-cols-5 gap-1 rounded-xl border border-white/[.08] bg-slate-950/70 p-1 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileView('chat')}
          className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition ${mobileView === 'chat' ? 'bg-cyan-400/15 text-cyan-100 ring-1 ring-cyan-300/30' : 'text-slate-400 hover:text-white'}`}
        >
          <MessageSquare size={14} />
          <span>Chat</span>
        </button>
        {sidebarTabs.map((tab) => {
          const Icon = tab.icon
          const active = mobileView === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => { setMobileView(tab.id); setSidebarTab(tab.id) }}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition ${active ? 'bg-cyan-400/15 text-cyan-100 ring-1 ring-cyan-300/30' : 'text-slate-400 hover:text-white'}`}
            >
              <Icon size={14} />
              <span className="truncate">{tab.id === 'focus' ? 'Focus' : tab.label}</span>
            </button>
          )
        })}
      </div>

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_410px]">
        {/* LEFT PANE: CHAT & SUMMARIES */}
        <section className={`${mobileView === 'chat' ? 'flex' : 'hidden lg:flex'} relative min-h-0 flex-col overflow-hidden rounded-[24px] border border-white/[.12] bg-slate-950 shadow-2xl shadow-black/30`}>
          <WavesShaderBackground />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-slate-950/65 backdrop-blur-[1px]" />

          <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[.09] bg-slate-950/45 px-4 py-3 backdrop-blur-md sm:px-5">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Sparkles size={15} className="text-cyan-300" />
                Learning conversation
                {sending && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/25 bg-cyan-400/10 px-2.5 py-0.5 text-[10px] font-medium text-cyan-200">
                    <LoaderCircle size={11} className="animate-spin" />
                    Processing…
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">Private to your student account</div>
            </div>
            <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor="companion-subject">Current learning subject</label>
              <select
                id="companion-subject"
                value={session?.subject_id || ''}
                onChange={(event) => chooseSubject(event.target.value)}
                className="max-w-40 rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-300"
              >
                <option value="">All subjects</option>
                {profile?.subjects?.map((subject) => (
                  <option value={subject.id} key={subject.id}>{subject.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowSummaries((value) => !value)}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5"
              >
                {showSummaries ? 'Conversation' : 'Past summaries'}
              </button>
            </div>
          </div>

          {showSummaries ? (
            <div className="companion-scroll relative z-10 min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden p-4 pr-3 sm:p-5 sm:pr-4">
              {summaries.length ? summaries.map((item) => (
                <article key={item.id} className="rounded-xl border border-white/[.1] bg-slate-950/75 p-4 backdrop-blur-md">
                  <div className="text-xs font-semibold text-cyan-200">{new Date(`${item.summary_date}T12:00:00`).toLocaleDateString()}</div>
                  <div className="mt-2 text-sm text-slate-300">Topics: {(item.summary.topics_discussed || []).join(', ') || 'No topics recorded'}</div>
                  <div className="mt-1 text-xs text-slate-500">Suggested revision: {(item.summary.recommended_revision || []).join(', ') || 'Nothing flagged yet'}</div>
                </article>
              )) : (
                <div className="py-10 text-center text-sm text-slate-400">Your daily summaries will appear here after a conversation.</div>
              )}
            </div>
          ) : (
            <div ref={scrollRef} className="companion-scroll relative z-10 min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden p-4 pr-3 sm:p-5 sm:pr-4">
              {busy && greeting && (
                <div className="flex h-full min-h-40 items-center justify-center text-sm text-slate-300">
                  <LoaderCircle className="mr-2 animate-spin" size={17} />
                  Preparing your learning context…
                </div>
              )}

              {!busy && greeting && (
                <div className="flex h-full flex-col items-center justify-center py-6 text-center">
                  <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl border border-cyan-300/25 bg-cyan-400/10 text-cyan-200">
                    <Sparkles size={22} />
                  </div>
                  <h2 className="text-base font-semibold text-white">Ready to study together</h2>
                  <p className="mt-1 max-w-md text-xs leading-5 text-slate-300">
                    Ask a concept question, record a voice prompt, or pick a recommended topic below to start.
                  </p>
                  {profile?.recommendations?.length > 0 && (
                    <div className="mt-5 flex max-w-xl flex-wrap justify-center gap-2">
                      {profile.recommendations.slice(0, 3).map((item) => (
                        <button
                          key={`starter-${item.subject}-${item.topic}`}
                          type="button"
                          onClick={() => askAboutTopic(item)}
                          className="rounded-full border border-cyan-300/25 bg-slate-950/65 px-3.5 py-2 text-xs text-cyan-100 backdrop-blur-md transition hover:border-cyan-300/45 hover:bg-cyan-300/15"
                        >
                          Practice: {item.topic}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {messages.map((message) => (
                <div key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {message.role !== 'user' && <Avatar active={voiceState === 'speaking' || sending} />}
                  <div className={`max-w-[88%] rounded-2xl px-4 py-3 backdrop-blur-md sm:max-w-[75%] ${message.role === 'user' ? 'rounded-br-md bg-indigo-500/30 text-indigo-50 ring-1 ring-indigo-300/25' : 'rounded-bl-md border border-white/[.1] bg-slate-950/80 text-slate-200'}`}>
                    <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                      <span>{timeLabel(message.created_at || Date.now())}</span>
                      {message.channel === 'voice' && message.role === 'user' && (
                        <>
                          <span>·</span>
                          <AudioLines size={11} />
                          Voice transcript
                        </>
                      )}
                      {message.memories_saved?.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/25 bg-cyan-400/10 px-2 py-0.5 text-[10px] text-cyan-200">
                          <BrainCircuit size={10} />
                          Remembered ({message.memories_saved.length})
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {sending && (
                <div role="status" aria-live="polite" className="flex items-start gap-3">
                  <Avatar active />
                  <div className="inline-flex items-center gap-3 rounded-2xl rounded-bl-md border border-cyan-300/20 bg-slate-950/80 px-4 py-3 text-sm text-slate-200 backdrop-blur-md">
                    <span className="flex items-center gap-1" aria-hidden="true">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-300 [animation-delay:-0.3s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-300 [animation-delay:-0.15s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-300" />
                    </span>
                    <span className="text-xs font-medium text-cyan-100">Processing your request…</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {!showSummaries && voiceState !== 'disconnected' && (
            <div className="pointer-events-none absolute inset-x-0 bottom-20 z-20 flex flex-col items-center justify-center">
              <div className="pointer-events-auto relative flex h-32 w-32 items-center justify-center">
                <span
                  ref={haloRef}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 rounded-full transition-colors duration-200 ${voiceState === 'transcribing' ? 'animate-pulse bg-amber-400/25' : voiceDetected ? 'bg-cyan-400/35 shadow-[0_0_45px_rgba(34,211,238,0.5)]' : 'bg-cyan-400/15'}`}
                />
                <span
                  ref={ringRef}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-3 rounded-full border transition-colors duration-200 ${voiceState === 'transcribing' ? 'border-amber-300/50' : voiceDetected ? 'border-cyan-300/80' : 'border-cyan-300/35'}`}
                />
                <button
                  ref={coreRef}
                  type="button"
                  onClick={voiceState === 'recording' ? stopVoiceRecording : undefined}
                  disabled={voiceState === 'transcribing'}
                  title={voiceState === 'recording' ? 'Tap circle to stop & transcribe' : 'Transcribing voice'}
                  aria-label={voiceState === 'recording' ? 'Stop recording and transcribe' : 'Transcribing voice'}
                  className={`relative grid h-20 w-20 place-items-center rounded-full border text-white shadow-2xl backdrop-blur-md transition-colors duration-200 ${voiceState === 'transcribing' ? 'border-amber-300/45 bg-amber-500/25 text-amber-100' : voiceDetected ? 'border-cyan-200/80 bg-gradient-to-br from-cyan-500 to-indigo-500 shadow-[0_0_35px_rgba(34,211,238,0.55)]' : 'border-cyan-300/40 bg-slate-950/85 hover:border-cyan-300/70'}`}
                >
                  {voiceState === 'transcribing' ? (
                    <LoaderCircle size={26} className="animate-spin" />
                  ) : (
                    <Mic size={26} className={voiceDetected ? 'text-white' : 'text-cyan-200'} />
                  )}
                </button>
              </div>
              <span className={`mt-1 text-[11px] font-medium drop-shadow ${voiceState === 'transcribing' ? 'text-amber-200' : voiceDetected ? 'text-cyan-200' : 'text-slate-300'}`}>
                {voiceState === 'transcribing'
                  ? 'Transcribing…'
                  : voiceDetected
                    ? 'Voice detected'
                    : 'Listening…'}
              </span>
            </div>
          )}

          {!showSummaries && (
            <div className="relative z-10 shrink-0 border-t border-white/[.09] bg-slate-950/65 px-4 py-3 backdrop-blur-md sm:px-5">
              <form onSubmit={(event) => { event.preventDefault(); void sendMessage(text, voiceDraftRef.current ? 'voice' : 'text') }} className="flex items-center gap-2">
                <input
                  ref={messageInputRef}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  maxLength={4000}
                  placeholder={voiceState === 'recording' ? 'Recording… tap mic or circle to transcribe' : voiceState === 'transcribing' ? 'Whisper is transcribing your recording…' : sending ? 'Waiting for response…' : 'Ask a question or choose a suggested topic…'}
                  className="min-w-0 flex-1 rounded-xl border border-white/15 bg-slate-950/85 px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-400 focus:border-cyan-300/45"
                />
                <button
                  type="button"
                  onClick={voiceState === 'recording' ? stopVoiceRecording : () => void connectVoice()}
                  disabled={!session || sending || voiceState === 'transcribing'}
                  title={voiceState === 'recording' ? 'Stop & transcribe' : voiceState === 'transcribing' ? 'Transcribing…' : 'Record voice'}
                  aria-label={voiceState === 'recording' ? 'Stop recording and transcribe' : voiceState === 'transcribing' ? 'Transcribing voice' : 'Start voice recording'}
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition disabled:opacity-45 ${
                    voiceState === 'recording'
                      ? 'border-rose-400/50 bg-rose-500/20 text-rose-200 animate-pulse'
                      : voiceState === 'transcribing'
                        ? 'border-amber-300/35 bg-amber-400/15 text-amber-200'
                        : 'border-white/15 bg-slate-900/80 text-cyan-200 hover:border-cyan-300/45 hover:bg-cyan-400/10'
                  }`}
                >
                  {voiceState === 'transcribing' ? <LoaderCircle size={16} className="animate-spin" /> : <Mic size={16} />}
                </button>
                <button
                  type="submit"
                  disabled={sending || !text.trim() || voiceState === 'recording' || voiceState === 'transcribing'}
                  aria-label={sending ? 'Processing message' : 'Send message'}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-500 text-white disabled:opacity-45"
                >
                  {sending ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={16} />}
                </button>
              </form>
            </div>
          )}
        </section>

        {/* RIGHT PANE: TABBED STUDY TOOLS */}
        <aside className={`${mobileView === 'chat' ? 'hidden lg:flex' : 'flex'} min-h-0 flex-col overflow-hidden rounded-[24px] border border-white/[.08] bg-slate-900/65 backdrop-blur-xl`}>
          <div className="hidden shrink-0 grid-cols-4 gap-1 border-b border-white/[.07] bg-slate-950/40 p-2 lg:grid" role="tablist" aria-label="Companion tools">
            {sidebarTabs.map((tab) => {
              const Icon = tab.icon
              const active = sidebarTab === tab.id
              const badgeCount = tab.id === 'focus' ? activeGoalsCount : tab.id === 'memory' ? activeMemoriesCount : 0
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSidebarTab(tab.id)}
                  className={`flex items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-medium transition ${active ? 'bg-cyan-400/15 text-cyan-100 ring-1 ring-cyan-300/30' : 'text-slate-400 hover:bg-white/[.04] hover:text-slate-200'}`}
                >
                  <Icon size={13} />
                  <span className="truncate">{tab.label}</span>
                  {badgeCount > 0 && (
                    <span className="rounded-full bg-cyan-300/20 px-1.5 py-0.5 text-[10px] leading-none text-cyan-200">
                      {badgeCount}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <div className="companion-scroll min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden p-4 pr-3">
            {sidebarTab === 'study' && (
              <>
                <section className="rounded-2xl border border-white/[.08] bg-slate-950/50 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Target size={16} className="text-cyan-300" />
                      Learning snapshot
                    </h2>
                    <span className="text-[10px] text-slate-500">assessment evidence</span>
                  </div>
                  {profile ? (
                    <>
                      <div className="grid grid-cols-3 gap-2">
                        {[['Subjects', profile.summary?.available_subjects || 0], ['Assessed', profile.summary?.assessed_topics || 0], ['Strong', profile.summary?.mastered_topics || 0]].map(([label, count]) => (
                          <div key={label} className="rounded-xl border border-white/[.06] bg-slate-950/70 p-3">
                            <div className="text-lg font-semibold text-white">{count}</div>
                            <div className="text-[10px] text-slate-500">{label}</div>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 space-y-2">
                        <h3 className="text-xs font-semibold text-slate-300">Knowledge gaps to revisit</h3>
                        {profile.knowledge_gaps?.length ? profile.knowledge_gaps.slice(0, 4).map((gap) => (
                          <div key={`${gap.subject_id}-${gap.topic}`} className="flex items-start gap-2 rounded-lg bg-amber-300/[.05] px-3 py-2">
                            <span className="mt-1 h-1.5 w-1.5 rounded-full bg-amber-300" />
                            <div className="min-w-0">
                              <div className="text-xs text-slate-200">{gap.topic}</div>
                              <div className="text-[10px] text-slate-500">{gap.subject_name} · {gap.reason} · {gap.accuracy}% ({gap.evidence_count} answers)</div>
                            </div>
                          </div>
                        )) : (
                          <p className="text-xs text-slate-500">No assessed gaps found yet. Practice results will help identify where to focus.</p>
                        )}
                      </div>

                      <div className="mt-4 border-t border-white/[.07] pt-3">
                        <h3 className="mb-2 text-xs font-semibold text-slate-300">Your subjects</h3>
                        <div className="flex flex-wrap gap-1.5">
                          {profile.subjects?.length ? profile.subjects.map((item) => (
                            <span key={item.id} className="rounded-full border border-white/[.08] bg-slate-950/60 px-2.5 py-1 text-[10px] text-slate-300">{item.name}</span>
                          )) : (
                            <span className="text-xs text-slate-500">Add subjects to personalize recommendations.</span>
                          )}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="h-24 animate-pulse rounded-xl bg-white/5" />
                  )}
                </section>

                <section className="rounded-2xl border border-white/[.08] bg-slate-950/50 p-4">
                  <h2 className="text-sm font-semibold text-white">Suggested next topics</h2>
                  <p className="mb-3 mt-1 text-[11px] text-slate-500">Pick one to start a conversation.</p>
                  {profile?.recommendations?.length ? (
                    <div className="space-y-2">
                      {profile.recommendations.slice(0, 5).map((item) => (
                        <button
                          type="button"
                          onClick={() => askAboutTopic(item)}
                          key={`${item.subject}-${item.topic}`}
                          className="w-full rounded-lg border border-white/[.06] bg-slate-950/60 px-3 py-2 text-left transition hover:border-cyan-300/30 hover:bg-cyan-300/[.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/50"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-200">{item.topic}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[9px] ${item.priority < 0 ? 'bg-cyan-300/10 text-cyan-200' : item.priority === 0 ? 'bg-amber-300/10 text-amber-200' : 'bg-indigo-300/10 text-indigo-200'}`}>
                              {item.priority < 0 ? 'Prerequisite' : item.priority === 0 ? 'Practice' : 'Explore'}
                            </span>
                          </div>
                          <div className="mt-1 text-[10px] text-slate-500">{item.subject} · {item.reason}</div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">Add lesson topics or complete practice to get a tailored next step.</p>
                  )}

                  <div className="mt-4 border-t border-white/[.07] pt-3">
                    <h3 className="mb-2 text-xs font-semibold text-slate-300">Recently studied</h3>
                    <div className="space-y-1.5">
                      {profile?.recent_activities?.length ? profile.recent_activities.slice(0, 4).map((item, index) => (
                        <div key={`${item.created_at}-${index}`} className="flex justify-between gap-2 text-[10px]">
                          <span className="truncate text-slate-400">{item.topic || 'Learning activity'}</span>
                          <span className="shrink-0 text-slate-500">{item.activity_type.replaceAll('_', ' ')}</span>
                        </div>
                      )) : (
                        <span className="text-[10px] text-slate-500">Your reading and practice activity will appear here.</span>
                      )}
                    </div>

                    <h3 className="mb-2 mt-4 text-xs font-semibold text-slate-300">Topic status</h3>
                    <div className="companion-scroll max-h-36 space-y-1.5 overflow-y-auto overflow-x-hidden pr-1.5">
                      {profile?.topics?.length ? profile.topics.slice(0, 8).map((item) => (
                        <div key={`${item.subject_id}-${item.normalized_topic}`} className="flex justify-between gap-2 text-[10px]">
                          <span className="truncate text-slate-400">{item.subject_name} · {item.topic}</span>
                          <span className="shrink-0 capitalize text-slate-500">{item.status.replaceAll('_', ' ')}</span>
                        </div>
                      )) : (
                        <span className="text-[10px] text-slate-500">No topics yet.</span>
                      )}
                    </div>
                  </div>
                </section>

                {profile?.performance_trends?.length > 0 && (
                  <section className="rounded-2xl border border-white/[.08] bg-slate-950/50 p-4">
                    <h2 className="mb-3 text-sm font-semibold text-white">Practice trend · last 30 days</h2>
                    <div className="space-y-2">
                      {profile.performance_trends.slice(0, 4).map((item) => (
                        <div key={`${item.subject_id}-${item.subject_name}`} className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/60 px-3 py-2">
                          <div>
                            <div className="text-xs text-slate-200">{item.subject_name}</div>
                            <div className="text-[10px] text-slate-500">{item.recent_accuracy == null ? 'No recent scored answers' : `${item.recent_accuracy}% recent accuracy`}</div>
                          </div>
                          <span className={`text-[10px] capitalize ${item.direction === 'improving' ? 'text-emerald-300' : item.direction === 'declining' ? 'text-amber-300' : 'text-slate-400'}`}>
                            {item.change_points == null ? 'Need more history' : `${item.change_points > 0 ? '+' : ''}${item.change_points} pts · ${item.direction}`}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="mt-2 text-[10px] text-slate-600">Compared with the previous 30 days; based on submitted MCQ answers.</p>
                  </section>
                )}

                <p className="px-1 text-[10px] leading-4 text-slate-600">
                  Mastery is estimated from submitted multiple-choice answers only. Reading or receiving an explanation is not counted as understanding.
                </p>
              </>
            )}

            {sidebarTab === 'focus' && (
              <>
                <section className="rounded-2xl border border-white/[.08] bg-slate-950/50 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white">Daily goals</h2>
                    <button type="button" onClick={openGoalModal} className="rounded-lg border border-cyan-300/20 px-2.5 py-1.5 text-xs text-cyan-100 hover:bg-cyan-300/10">
                      + Add goal
                    </button>
                  </div>
                  {profile?.preferences?.goals?.length ? profile.preferences.goals.map((goal, i) => (
                    <div key={goal.id || i} className="flex items-center justify-between gap-2 border-b border-white/[.05] py-2 text-xs text-slate-300 last:border-b-0">
                      <span>{goal.title}</span>
                      <button type="button" title="Mark goal complete" onClick={() => completeGoal(goal)} className="rounded-md p-1 text-emerald-300 hover:bg-emerald-300/10">
                        <Check size={15} />
                      </button>
                    </div>
                  )) : (
                    <p className="text-xs leading-5 text-slate-500">Set a small study target. Your companion can keep it in mind during future sessions.</p>
                  )}
                </section>

                <FocusTimer sessionId={session?.id} />
              </>
            )}

            {sidebarTab === 'memory' && (
              <section className="space-y-4 rounded-2xl border border-white/[.08] bg-slate-950/50 p-4">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                    <BrainCircuit size={16} className="text-cyan-300" />
                    Long-term memory
                  </h2>
                  <p className="mt-1 text-[11px] leading-4 text-slate-400">
                    Your study preferences, exam dates, and notes are remembered across conversations.
                  </p>
                </div>

                <form onSubmit={addMemory} className="space-y-2">
                  <div className="flex gap-2">
                    <select
                      aria-label="Memory category"
                      value={memoryCategory}
                      onChange={(event) => setMemoryCategory(event.target.value)}
                      className="rounded-lg border border-white/10 bg-slate-950 px-2.5 py-2 text-xs text-slate-200"
                    >
                      <option value="note">Note</option>
                      <option value="preference">Preference</option>
                      <option value="study_plan">Study plan</option>
                      <option value="struggle">Struggle</option>
                      <option value="fact">Fact</option>
                    </select>
                    <input
                      type="text"
                      value={memoryDraft}
                      onChange={(event) => setMemoryDraft(event.target.value)}
                      maxLength={300}
                      placeholder="e.g., Explain with bullet points"
                      className="min-w-0 flex-1 rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white outline-none placeholder:text-slate-500 focus:border-cyan-300/40"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingMemory || memoryDraft.trim().length < 2}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-300/25 bg-cyan-400/10 px-3 py-2 text-xs font-medium text-cyan-100 hover:bg-cyan-400/20 disabled:opacity-45"
                  >
                    {savingMemory ? <LoaderCircle size={13} className="animate-spin" /> : <Plus size={13} />}
                    {savingMemory ? 'Saving…' : 'Remember this'}
                  </button>
                </form>

                <div className="space-y-2 border-t border-white/[.07] pt-3">
                  {profile?.memories?.length ? (
                    profile.memories.map((item) => (
                      <div key={item.id} className="flex items-start justify-between gap-2 rounded-xl border border-white/[.07] bg-slate-950/65 p-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-full border border-cyan-300/20 bg-cyan-400/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-cyan-200">
                              {item.category.replace('_', ' ')}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {item.source === 'manual' ? 'Saved' : 'Auto'}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs leading-5 text-slate-200">{item.content}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void removeMemory(item.id)}
                          aria-label={`Forget memory: ${item.content}`}
                          title="Forget this memory"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs leading-5 text-slate-500">
                      No memories saved yet. Share your study style, exam dates, or say “remember that…” in chat.
                    </p>
                  )}
                </div>
              </section>
            )}

            {sidebarTab === 'privacy' && (
              <section className="rounded-2xl border border-white/[.08] bg-slate-950/50 p-4">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                  <ShieldCheck size={16} className="text-emerald-300" />
                  Privacy controls
                </h2>
                <label className="flex cursor-pointer items-start gap-3 py-2">
                  <input type="checkbox" checked={Boolean(profile?.privacy?.voice_enabled)} onChange={(event) => updateConsent('voice_enabled', event.target.checked)} className="mt-0.5 accent-cyan-400" />
                  <span>
                    <span className="block text-xs text-slate-200">Allow voice recording and save transcripts</span>
                    <span className="mt-1 block text-[10px] leading-4 text-slate-500">When you stop recording, audio is sent to Groq Whisper for transcription. NeuroLearn stores the transcript with chat, not the audio.</span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-3 border-t border-white/[.06] py-2">
                  <input type="checkbox" checked={Boolean(profile?.privacy?.emotional_awareness_enabled)} onChange={(event) => updateConsent('emotional_awareness_enabled', event.target.checked)} className="mt-0.5 accent-cyan-400" />
                  <span>
                    <span className="block text-xs text-slate-200">Optional conversational support</span>
                    <span className="mt-1 block text-[10px] leading-4 text-slate-500">Uses text cues only; signals are uncertain and are not a diagnosis.</span>
                  </span>
                </label>
                <label className="mt-2 block border-t border-white/[.06] pt-3 text-xs text-slate-300">
                  Explanation level
                  <select value={profile?.preferred_level || 'adaptive'} onChange={(event) => updateConsent('preferred_level', event.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-slate-200">
                    <option value="adaptive">Adaptive</option>
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </label>
                <button type="button" onClick={() => setShowDeleteConfirm(true)} className="mt-4 w-full rounded-lg border border-rose-300/20 bg-rose-500/5 px-3 py-2 text-xs text-rose-200 hover:bg-rose-500/10">
                  Delete companion memory
                </button>
              </section>
            )}
          </div>
        </aside>
      </div>
    </div>

    {showGoalModal && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        onClick={closeGoalModal}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-goal-title"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => { if (event.key === 'Escape') closeGoalModal() }}
          className="relative w-full max-w-md rounded-2xl border border-cyan-300/20 bg-slate-900/95 p-6 shadow-2xl shadow-black/50 backdrop-blur-xl"
        >
          <button
            type="button"
            onClick={closeGoalModal}
            disabled={savingGoal}
            aria-label="Close add goal dialog"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white disabled:opacity-40"
          >
            <X size={16} />
          </button>

          <div className="mb-4 flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl border border-cyan-300/25 bg-cyan-400/10 text-cyan-300">
              <Target size={18} />
            </div>
            <div>
              <h2 id="add-goal-title" className="text-base font-semibold text-white">Add daily study goal</h2>
              <p className="text-xs text-slate-400">What would you like to work towards?</p>
            </div>
          </div>

          <form onSubmit={submitGoal} className="space-y-4">
            <div>
              <label htmlFor="companion-goal-input" className="sr-only">Study goal</label>
              <input
                id="companion-goal-input"
                ref={goalInputRef}
                type="text"
                value={goalTitle}
                onChange={(event) => setGoalTitle(event.target.value)}
                maxLength={200}
                placeholder="e.g., Review Newton's laws & solve 10 MCQs"
                className="w-full rounded-xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-300/45"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeGoalModal}
                disabled={savingGoal}
                className="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/5 disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingGoal || !goalTitle.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-45"
              >
                {savingGoal && <LoaderCircle size={14} className="animate-spin" />}
                {savingGoal ? 'Saving…' : 'Save goal'}
              </button>
            </div>
          </form>
        </div>
      </div>
    )}

    {showVoiceConsentModal && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        onClick={() => { if (!savingVoiceConsent) setShowVoiceConsentModal(false) }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="voice-consent-title"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => { if (event.key === 'Escape' && !savingVoiceConsent) setShowVoiceConsentModal(false) }}
          className="relative w-full max-w-md rounded-2xl border border-cyan-300/20 bg-slate-900/95 p-6 shadow-2xl shadow-black/50 backdrop-blur-xl"
        >
          <button
            type="button"
            onClick={() => setShowVoiceConsentModal(false)}
            disabled={savingVoiceConsent}
            aria-label="Close voice consent dialog"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white disabled:opacity-40"
          >
            <X size={16} />
          </button>

          <div className="mb-3 flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl border border-cyan-300/25 bg-cyan-400/10 text-cyan-300">
              <Mic size={18} />
            </div>
            <div>
              <h2 id="voice-consent-title" className="text-base font-semibold text-white">Enable voice recording?</h2>
              <p className="text-xs text-slate-400">One-time consent (can be turned off in Privacy)</p>
            </div>
          </div>

          <p className="text-xs leading-5 text-slate-300">
            When you stop recording, audio is sent to Groq Whisper for transcription. NeuroLearn stores only the transcript in your chat — not the audio recording.
          </p>

          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowVoiceConsentModal(false)}
              disabled={savingVoiceConsent}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/5 disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={enableVoiceAndRecord}
              disabled={savingVoiceConsent}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-45"
            >
              {savingVoiceConsent && <LoaderCircle size={14} className="animate-spin" />}
              {savingVoiceConsent ? 'Enabling…' : 'Allow & start recording'}
            </button>
          </div>
        </div>
      </div>
    )}

    {showDeleteConfirm && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        onClick={() => { if (!deletingMemory) setShowDeleteConfirm(false) }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-memory-title"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => { if (event.key === 'Escape' && !deletingMemory) setShowDeleteConfirm(false) }}
          className="relative w-full max-w-md rounded-2xl border border-rose-400/20 bg-slate-900/95 p-6 shadow-2xl shadow-black/50 backdrop-blur-xl"
        >
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(false)}
            disabled={deletingMemory}
            aria-label="Close confirmation dialog"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white disabled:opacity-40"
          >
            <X size={16} />
          </button>

          <div className="mb-3 flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl border border-rose-400/25 bg-rose-500/10 text-rose-300">
              <ShieldCheck size={18} />
            </div>
            <h2 id="delete-memory-title" className="text-base font-semibold text-white">Delete companion memory?</h2>
          </div>

          <p className="text-xs leading-5 text-slate-400">
            This removes companion messages, summaries, activities, goals, and derived topic memory. Your original subject and assessment records will remain.
          </p>

          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(false)}
              disabled={deletingMemory}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/5 disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteMemory}
              disabled={deletingMemory}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 disabled:opacity-45"
            >
              {deletingMemory && <LoaderCircle size={14} className="animate-spin" />}
              {deletingMemory ? 'Deleting…' : 'Delete memory'}
            </button>
          </div>
        </div>
      </div>
    )}
  </div>
}
