const BASE_URL = 'http://localhost:3001'

async function request(url: string, options?: RequestInit): Promise<any> {
  const response = await fetch(`${BASE_URL}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  const text = await response.text()
  const data = text ? JSON.parse(text) : null
  if (!response.ok) {
    const error = new Error(data?.message || data?.error || `HTTP ${response.status}`)
    ;(error as any).status = response.status
    ;(error as any).data = data
    throw error
  }
  return data
}

// 认证
export function sendCode(phone: string) {
  return request('/api/auth/send-code', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  })
}

export function login(phone: string, code: string, role: string) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ phone, code, role }),
  })
}

export function wxLogin(role = 'student') {
  return request('/api/auth/wx-login', {
    method: 'POST',
    body: JSON.stringify({ role }),
  })
}

// 学生信息
export function saveStudentInfo(data: { stage: string; grade: number; subjects: string[]; user_id: string }) {
  return request('/api/student', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function getStudentInfo(userId: string) {
  return request(`/api/student/${userId}`)
}

export function updateStudentInfo(studentId: string, data: { grade?: number; subjects?: string[]; stage?: string }) {
  return request(`/api/student/${studentId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  })
}

export function getUserInfo(userId: string) {
  return request(`/api/user/${userId}`)
}

export function updateTimeLimit(userId: string, minutes: number) {
  return request(`/api/user/${userId}/limit`, {
    method: 'PUT',
    body: JSON.stringify({ daily_limit_time: minutes }),
  })
}

// 试卷
export function getPapers(params?: { grade?: number; subject?: string; year?: number; paper_type?: string; district?: string; level?: string }) {
  const query = new URLSearchParams()
  if (params?.grade) query.set('grade', String(params.grade))
  if (params?.subject) query.set('subject', params.subject)
  if (params?.year) query.set('year', String(params.year))
  if (params?.paper_type) query.set('paper_type', params.paper_type)
  if (params?.district) query.set('district', params.district)
  if (params?.level) query.set('level', params.level)
  return request(`/api/papers?${query.toString()}`)
}

export function getPaperDetail(paperId: string) {
  return request(`/api/papers/${paperId}`)
}

export function getPaperQuestions(paperId: string, subject?: string) {
  const query = subject ? `?subject=${encodeURIComponent(subject)}` : ''
  return request(`/api/papers/${paperId}/questions${query}`)
}

export const getQuestions = getPaperQuestions

// AI
export function getAIAnalysis(qId: string) {
  return request(`/api/ai/analysis/${qId}`)
}

export function searchByImage(data: string | { imageBase64: string; subject?: string; paper_id?: string; recognizedText?: string; maxQuestions?: number }) {
  const payload = typeof data === 'string' ? { imageBase64: data } : data
  return request('/api/ai/search-image', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function recognizeAnswerSheet(data: { paper_id: string; imageBase64?: string; answers?: Record<string, string> }) {
  return request('/api/ai/recognize-answer-sheet', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function gradePaper(data: { student_id: string; paper_id: string; answers: Record<string, string>; cost_time: number }) {
  return request('/api/ai/grade-paper', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function gradeQuestion(data: { student_id: string; q_id: string; answer: string }) {
  return request('/api/ai/grade-question', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

// 错题本
export function getErrorRecords(studentId: string) {
  return request(`/api/errors?student_id=${studentId}`)
}

export function addErrorRecord(data: { student_id: string; q_id: string; wrong_tag: string }) {
  return request('/api/errors', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function markErrorMastered(errId: string) {
  return request(`/api/errors/${errId}/mastered`, { method: 'PUT' })
}

export const markMastered = markErrorMastered

// 学习记录
export function getStudyRecords(studentId: string) {
  return request(`/api/study-records?student_id=${studentId}`)
}

export function saveStudyRecord(data: { student_id: string; paper_id: string; cost_time: number; correct_rate: number }) {
  return request('/api/study-records', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

// 亲子绑定
export function generateBindCode(studentId: string) {
  return request('/api/bind/generate-code', {
    method: 'POST',
    body: JSON.stringify({ student_id: studentId }),
  })
}

export function bindStudent(data: { parent_id: string; student_id: string }) {
  return request('/api/bind', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

// 家长数据
export function getParentDashboard(parentId: string) {
  return request(`/api/parent/dashboard?parent_id=${parentId}`)
}

// 学校列表
export function getSchools() {
  return request('/api/schools')
}

// 收藏
export function addFavorite(userId: string, paperId: string) {
  return request('/api/favorites', {
    method: 'POST',
    body: JSON.stringify({ user_id: userId, paper_id: paperId }),
  })
}

export function removeFavorite(userId: string, paperId: string) {
  return request('/api/favorites', {
    method: 'DELETE',
    body: JSON.stringify({ user_id: userId, paper_id: paperId }),
  })
}

export function getFavorites(userId: string) {
  return request(`/api/favorites?user_id=${userId}`)
}
