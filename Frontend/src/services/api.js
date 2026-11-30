const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '')
const AI_BASE_URL = (import.meta.env.VITE_AI_API_BASE_URL || '/api').replace(/\/+$/, '')
const KNOWLEDGE_TOKEN =
  import.meta.env.VITE_KNOWLEDGE_API_TOKEN || ''

class ApiClient {
  constructor(baseUrl = BASE_URL) {
    this.baseUrl = baseUrl
  }

  getToken() {
    return localStorage.getItem('neurolearn_token')
  }

  async request(endpoint, options = {}) {
    const { data, headers = {}, isFormData = false, ...customConfig } = options

    const token = this.getToken()
    const defaultHeaders = {
      Accept: 'application/json',
    }

    if (!isFormData) {
      defaultHeaders['Content-Type'] = 'application/json'
    }

    if (token) {
      defaultHeaders['Authorization'] = `Bearer ${token}`
    }

    const config = {
      ...customConfig,
      headers: {
        ...defaultHeaders,
        ...headers,
      },
    }

    if (data !== undefined) {
      config.body = isFormData ? data : JSON.stringify(data)
    }

    const url = endpoint.startsWith('http') ? endpoint : `${this.baseUrl}${endpoint}`
    const response = await fetch(url, config)

    if (!response.ok) {
      let errorMessage = 'An unexpected error occurred.'
      try {
        const errorData = await response.json()
        if (typeof errorData.detail === 'string') {
          errorMessage = errorData.detail
        } else if (Array.isArray(errorData.detail)) {
          errorMessage = errorData.detail.map((d) => d.msg).join(', ')
        }
      } catch {
        errorMessage = `HTTP error ${response.status}: ${response.statusText}`
      }
      throw new Error(errorMessage)
    }

    if (response.status === 204) {
      return null
    }

    return response.json()
  }

  get(endpoint, options) {
    return this.request(endpoint, { ...options, method: 'GET' })
  }

  post(endpoint, data, options) {
    return this.request(endpoint, { ...options, method: 'POST', data })
  }

  put(endpoint, data, options) {
    return this.request(endpoint, { ...options, method: 'PUT', data })
  }

  patch(endpoint, data, options) {
    return this.request(endpoint, { ...options, method: 'PATCH', data })
  }

  delete(endpoint, options) {
    return this.request(endpoint, { ...options, method: 'DELETE' })
  }

  listLessons(subjectId) {
    return this.get(`/subjects/${encodeURIComponent(subjectId)}/lessons`)
  }

  createLesson(subjectId, data) {
    return this.post(`/subjects/${encodeURIComponent(subjectId)}/lessons`, data)
  }

  updateLesson(lessonId, data) {
    return this.patch(`/subjects/lessons/${encodeURIComponent(lessonId)}`, data)
  }

  deleteLesson(lessonId) {
    return this.delete(`/subjects/lessons/${encodeURIComponent(lessonId)}`)
  }

  getLessonConceptMap(lessonId) {
    return this.get(`/subjects/lessons/${encodeURIComponent(lessonId)}/concept-map`)
  }

  generateLessonConceptMap(lessonId) {
    return this.post(`/subjects/lessons/${encodeURIComponent(lessonId)}/concept-map/generate`, {})
  }

  listModelPapers(subjectId, lessonId) {
    const params = new URLSearchParams()
    if (subjectId) params.set('subject_id', subjectId)
    if (lessonId) params.set('lesson_id', lessonId)
    const query = params.size ? `?${params.toString()}` : ''
    return this.get(`/papers${query}`)
  }

  getModelPaper(paperId) {
    return this.get(`/papers/${encodeURIComponent(paperId)}`)
  }

  saveModelPaper(data) {
    return this.post('/papers', data)
  }

  updatePaperQuestions(paperId, data) {
    return this.patch(`/papers/${encodeURIComponent(paperId)}/questions`, data)
  }

  savePaperAttempt(paperId, data) {
    return this.post(`/papers/${encodeURIComponent(paperId)}/attempts`, data)
  }

  listPaperAttempts(paperId) {
    return this.get(`/papers/${encodeURIComponent(paperId)}/attempts`)
  }

  listMastery() {
    return this.get('/papers/mastery')
  }

  linkPaperStudent(studentEmail) {
    return this.post('/papers/teacher/students', { student_email: studentEmail })
  }

  listTeacherReviewQueue() {
    return this.get('/papers/teacher/review')
  }

  approvePaperAttempt(attemptId, data) {
    return this.post(`/papers/teacher/review/${encodeURIComponent(attemptId)}`, data)
  }

  listCourseMaterials(subjectId, lessonId) {
    const query = lessonId ? `?lesson_id=${encodeURIComponent(lessonId)}` : ''
    return this.get(`/classroom/materials/${encodeURIComponent(subjectId)}${query}`)
  }

  uploadCourseMaterial(formData) {
    return this.post('/classroom/materials', formData, { isFormData: true })
  }

  generatePaperFromMaterials(data) {
    return this.post('/classroom/generate-from-materials', data)
  }

  runLearningAgent(data) {
    return this.post('/classroom/agent/run', data, { isFormData: true })
  }

  async openTuitionResource(classId, resourceId) {
    const token = localStorage.getItem('neurolearn_token')
    const tab = window.open('about:blank', '_blank')
    const response = await fetch(`${this.baseUrl}/tuition/classes/${encodeURIComponent(classId)}/resources/${encodeURIComponent(resourceId)}/view`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (!response.ok) {
      tab?.close()
      throw new Error('Could not open this class resource.')
    }
    const url = URL.createObjectURL(await response.blob())
    if (tab) tab.location.href = url
    else window.location.href = url
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  async downloadTuitionResource(classId, resourceId, filename) {
    const token = localStorage.getItem('neurolearn_token')
    const response = await fetch(`${this.baseUrl}/tuition/classes/${encodeURIComponent(classId)}/resources/${encodeURIComponent(resourceId)}/view`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (!response.ok) throw new Error('Could not download this class resource.')
    const url = URL.createObjectURL(await response.blob())
    const link = document.createElement('a')
    link.href = url
    link.download = filename || 'class-resource'
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  getSubjectFeedback(subjectId, lessonId) {
    const query = lessonId ? `?lesson_id=${encodeURIComponent(lessonId)}` : ''
    return this.get(`/papers/feedback/${encodeURIComponent(subjectId)}${query}`)
  }

  getLearningGaps(subjectId, lessonId) {
    const query = lessonId ? `?lesson_id=${encodeURIComponent(lessonId)}` : ''
    return this.get(`/papers/learning-gaps/${encodeURIComponent(subjectId)}${query}`)
  }

  generateAdaptivePractice(subjectId, lessonId) {
    const query = lessonId ? `?lesson_id=${encodeURIComponent(lessonId)}` : ''
    return this.post(`/papers/adaptive-practice/${encodeURIComponent(subjectId)}${query}`, {})
  }

  getCompanionProfile() { return this.get('/companion/profile') }
  updateCompanionPreferences(data) { return this.put('/companion/profile/preferences', data) }
  createCompanionSession(data = {}) { return this.post('/companion/sessions', data) }
  updateCompanionSession(id, data) { return this.patch(`/companion/sessions/${encodeURIComponent(id)}`, data) }
  listCompanionSessions() { return this.get('/companion/sessions') }
  getCompanionMessages(id) { return this.get(`/companion/sessions/${encodeURIComponent(id)}/messages`) }
  sendCompanionMessage(id, data) { return this.post(`/companion/sessions/${encodeURIComponent(id)}/messages`, data) }
  createCompanionVoiceSession(id, sdp) { return this.post(`/companion/sessions/${encodeURIComponent(id)}/realtime-session`, { sdp }) }
  transcribeCompanionAudio(id, blob) {
    const form = new FormData()
    form.append('file', blob, 'voice-recording.webm')
    return this.request(`/companion/sessions/${encodeURIComponent(id)}/transcribe`, { method: 'POST', data: form, isFormData: true })
  }
  saveCompanionVoiceTranscript(id, data) { return this.post(`/companion/sessions/${encodeURIComponent(id)}/transcripts`, data) }
  endCompanionSession(id) { return this.post(`/companion/sessions/${encodeURIComponent(id)}/end`, {}) }
  listCompanionSummaries() { return this.get('/companion/summaries') }
  listCompanionMemories() { return this.get('/companion/memory') }
  createCompanionMemory(data) { return this.post('/companion/memory', data) }
  deleteCompanionMemory(id) { return this.delete(`/companion/memory/${encodeURIComponent(id)}`) }
  createCompanionGoal(data) { return this.post('/companion/goals', data) }
  updateCompanionGoal(id, data) { return this.patch(`/companion/goals/${encodeURIComponent(id)}`, data) }
  startFocusSession(data) { return this.post('/companion/focus-sessions', data) }
  finishFocusSession(id, data) { return this.post(`/companion/focus-sessions/${encodeURIComponent(id)}/finish`, data) }
  deleteCompanionHistory() { return this.delete('/companion/history') }
  recordLearningActivity(data) { return this.post('/companion/activity', data) }
}

class AiApiClient {
  constructor(baseUrl = AI_BASE_URL) {
    this.baseUrl = baseUrl
  }

  async request(endpoint, options = {}) {
    const { data, headers = {}, isFormData = false, ...customConfig } = options

    const defaultHeaders = {
      Accept: 'application/json',
      'x-knowledge-token': KNOWLEDGE_TOKEN,
    }

    if (!isFormData) {
      defaultHeaders['Content-Type'] = 'application/json'
    }

    const config = {
      ...customConfig,
      headers: {
        ...defaultHeaders,
        ...headers,
      },
    }

    if (data !== undefined) {
      config.body = isFormData ? data : JSON.stringify(data)
    }

    const url = endpoint.startsWith('http') ? endpoint : `${this.baseUrl}${endpoint}`
    const response = await fetch(url, config)

    if (!response.ok) {
      let errorMessage = 'AI API request failed.'
      try {
        const errorData = await response.json()
        if (typeof errorData.detail === 'string') {
          errorMessage = errorData.detail
        } else if (Array.isArray(errorData.detail)) {
          errorMessage = errorData.detail.map((d) => d.msg).join(', ')
        }
      } catch {
        errorMessage = `HTTP error ${response.status}: ${response.statusText}`
      }
      throw new Error(errorMessage)
    }

    if (response.status === 204) {
      return null
    }

    return response.json()
  }

  chat({ question, task_type = 'chat', subject, medium = 'en', provider }) {
    return this.request('/chat', {
      method: 'POST',
      data: { question, task_type, subject, medium, provider },
    })
  }

  generateModelPaper({ subject, prompt, medium = 'en', textSources = [], files = [] }) {
    const formData = new FormData()
    formData.set('subject', subject)
    formData.set('prompt', prompt)
    formData.set('medium', medium)
    formData.set('text_sources', JSON.stringify(textSources))
    files.forEach((file) => formData.append('files', file, file.name))
    return this.request('/model-papers', {
      method: 'POST',
      data: formData,
      isFormData: true,
    })
  }

  explain({ concept, subject, medium = 'en', provider }) {
    return this.request('/explain', {
      method: 'POST',
      data: { concept, subject, medium, provider },
    })
  }

  uploadKnowledgeFile(formData) {
    return this.request('/knowledge/sources', {
      method: 'POST',
      data: formData,
      isFormData: true,
    })
  }

  uploadKnowledgeText({
    title,
    text,
    subject,
    level = 'Grade 6',
    language = 'en',
    part_number,
    resource_type = 'resource',
  }) {
    return this.request('/knowledge/sources/text', {
      method: 'POST',
      data: {
        title,
        text,
        subject,
        level,
        language,
        part_number,
        resource_type,
      },
    })
  }

  listKnowledgeSources() {
    return this.request('/knowledge/sources', { method: 'GET' })
  }

  getKnowledgeSource(id) {
    return this.request(`/knowledge/sources/${id}`, { method: 'GET' })
  }

  deleteKnowledgeSource(id) {
    return this.request(`/knowledge/sources/${id}`, { method: 'DELETE' })
  }

  searchKnowledge({ query, subject, language }) {
    return this.request('/knowledge/search', {
      method: 'POST',
      data: { query, subject, language },
    })
  }

  getProviders() {
    return this.request('/providers', { method: 'GET' })
  }
}

export const api = new ApiClient()
export const aiApi = new AiApiClient()
