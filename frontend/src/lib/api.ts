/**
 * API client for the Vindhyachal backend.
 * All requests go through here so we have a single place
 * to handle auth tokens and error responses.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'

async function getToken(): Promise<string> {
  if (typeof window === 'undefined') return ''
  const { supabase } = await import('./supabase')
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token || ''
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getToken()

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  })

  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: 'Request failed' }))
    throw new Error(error.detail || `API error: ${res.status}`)
  }

  return res.json()
}

// typed API methods — one per feature

export const api = {
  // ask a question with context pruning
  ask: (data: {
    question: string
    textbook_id: string
    language?: string
    low_bandwidth?: boolean
  }) => request<{
    answer: string
    sources: Array<{ chapter: string; chapter_number: number; relevance: number; preview: string }>
    tokens_used: number
    tokens_saved: number
    cost_usd: number
    latency_ms: number
    follow_up_questions: string[]
  }>('/ask', { method: 'POST', body: JSON.stringify(data) }),

  // generate quiz
  quiz: (data: {
    textbook_id: string
    chapter_id?: string
    num_questions?: number
    difficulty?: string
  }) => request<{
    questions: Array<{
      question: string
      options: string[]
      correct_answer: number
      explanation: string
      chapter: string
    }>
    tokens_used: number
  }>('/quiz', { method: 'POST', body: JSON.stringify(data) }),

  // get chapter summaries
  summaries: (data: { textbook_id: string; chapter_id?: string }) =>
    request<{
      summaries: Array<{
        chapter_id: string
        chapter_number: number
        chapter_title: string
        summary: string
      }>
      tokens_used: number
    }>('/summaries', { method: 'POST', body: JSON.stringify(data) }),

  // evaluate student answer
  evaluate: (data: {
    question: string
    student_answer: string
    textbook_id: string
  }) => request<{
    score: number
    feedback: string
    correct_answer: string
    areas_to_improve: string[]
  }>('/evaluate', { method: 'POST', body: JSON.stringify(data) }),

  // upload PDF
  upload: (file: File, title: string) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('title', title)
    return getToken().then((token) =>
      fetch(`${API_URL}/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      }).then((res) => res.json())
    )
  },

  // get progress
  progress: () => request<{
    total_questions: number
    correct_answers: number
    study_streak: number
    xp_points: number
    badges: Array<{ id: string; name: string; description: string }>
    daily_activity: Array<{ date: string; queries: number }>
    total_tokens_saved: number
    total_cost_saved_usd: number
    avg_latency_ms: number
  }>('/progress'),

  // profile
  getProfile: () => request<{
    user_id: string
    preferred_language: string
    difficulty_level: string
    study_goal_minutes: number
    subjects_of_interest: string[]
  }>('/profile'),

  updateProfile: (data: {
    preferred_language?: string
    difficulty_level?: string
    study_goal_minutes?: number
    subjects_of_interest?: string[]
  }) => request('/profile', { method: 'PUT', body: JSON.stringify(data) }),

  // textbooks
  textbooks: () => request<Array<{
    id: string
    title: string
    total_chapters: number
    is_scanned: boolean
    created_at: string
  }>>('/textbooks'),

  // delete textbook
  deleteTextbook: (textbook_id: string) =>
    request<{ status: string }>(`/textbooks/${textbook_id}`, { method: 'DELETE' }),

  // chapters for a textbook
  chapters: (textbook_id: string) =>
    request<Array<{
      id: string
      textbook_id: string
      chapter_number: number
      title: string
      created_at: string
    }>>(`/textbooks/${textbook_id}/chapters`),

  // single chapter content
  chapterContent: (chapter_id: string) =>
    request<{
      id: string
      chapter_number: number
      title: string
      content: string
    }>(`/chapters/${chapter_id}`),

  // study planner
  studyPlan: (data: {
    textbook_id: string
    num_days?: number
    chapter_ids?: string[]
  }) => request<{
    plan: Array<{
      day: number
      title: string
      chapters: number[]
      topics: string[]
      activities: string[]
      duration_minutes: number
      tips: string
    }>
    overview: string
  }>('/study-plan', { method: 'POST', body: JSON.stringify(data) }),

  // SSE upload with real-time progress
  uploadStream: async (file: File, title: string, onProgress: (data: any) => void) => {
    const token = await getToken()
    const formData = new FormData()
    formData.append('file', file)
    formData.append('title', title)

    const res = await fetch(`${API_URL}/upload/stream`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    })

    if (!res.ok) {
      const error = await res.json().catch(() => ({ detail: 'Upload failed' }))
      throw new Error(error.detail || 'Upload failed')
    }

    const reader = res.body?.getReader()
    const decoder = new TextDecoder()

    if (!reader) throw new Error('No response stream')

    let finalResult: any = null

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      const text = decoder.decode(value, { stream: true })
      const lines = text.split('\n')

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6))
            onProgress(data)
            if (data.step === 'complete') finalResult = data
          } catch {}
        }
      }
    }

    return finalResult
  },

  // cost analytics
  costAnalytics: () => request<{
    total_queries: number
    total_baseline_tokens: number
    total_pruned_tokens: number
    total_cost_saved_usd: number
    avg_token_reduction_pct: number
  }>('/analytics/costs'),

  // key concepts
  concepts: (textbook_id: string, chapter_id?: string) =>
    request<{ concepts: Array<{ term: string; definition: string; importance: string }> }>(
      `/concepts/${textbook_id}${chapter_id ? `?chapter_id=${chapter_id}` : ''}`
    ),

  // study pack
  studyPack: (data: {
    textbook_id: string
    chapter_ids?: string[]
    include_summaries?: boolean
    include_key_concepts?: boolean
    include_quiz?: boolean
  }) => request('/study-pack', { method: 'POST', body: JSON.stringify(data) }),

  // health
  health: () => request<{ status: string }>('/health'),
}
