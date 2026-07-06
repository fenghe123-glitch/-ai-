import { SUBJECTS, DISTRICTS } from '@/utils/constant'

export interface Paper {
  paper_id: string
  school_id: string
  school_name: string
  grade: number
  subject: string
  year: number
  paper_type: string
  paper_type_label: string
  title: string
  district: string
  level: string
  level_label: string
  question_count: number
  pdf_url: string
  difficulty: string
  favorites: number
}

export interface Question {
  q_id: string
  paper_id: string
  subject: string
  knowledge_point: string
  q_type: string
  q_type_label: string
  content: string
  options?: string[]
  standard_answer: string
  score: number
}

export interface AIAnalysis {
  analysis_id: string
  q_id: string
  knowledge_text: string
  thinking_step: string[]
  standard_answer: string
  standard_answer_text?: string
  error_tips: string
  similar_q_ids: string[]
}

export interface ErrorRecord {
  err_id: string
  student_id: string
  q_id: string
  question: Question
  wrong_tag: string
  wrong_tag_label: string
  create_time: string
  is_mastered: boolean
}

export interface StudyRecord {
  record_id: string
  student_id: string
  paper_id: string
  paper_title: string
  cost_time: number
  finish_time: string
  correct_rate: number
}

// 生成模拟试卷
export function generateMockPapers(count = 20): Paper[] {
  const types = [
    { value: 'unit', label: '单元测试' },
    { value: 'midterm', label: '期中考试' },
    { value: 'final', label: '期末考试' },
  ]
  const levels = [
    { value: 'first', label: '一梯队' },
    { value: 'second', label: '二梯队' },
    { value: 'district', label: '区统考' },
  ]
  const schools = [
    '上海实验小学', '上海外国语学校', '复旦附中', '华师大二附中',
    '建平中学', '南洋模范中学', '大同中学', '格致中学',
    '延安中学', '控江中学', '七宝中学', '复兴高级中学',
  ]
  const difficulties = ['简单', '中等', '较难']

  const papers: Paper[] = []
  for (let i = 0; i < count; i++) {
    const grade = Math.floor(Math.random() * 9) + 1
    const subject = SUBJECTS[Math.floor(Math.random() * SUBJECTS.length)].value
    const type = types[Math.floor(Math.random() * types.length)]
    const level = levels[Math.floor(Math.random() * levels.length)]
    const school = schools[Math.floor(Math.random() * schools.length)]
    const district = DISTRICTS[Math.floor(Math.random() * DISTRICTS.length)]
    const year = [2024, 2025, 2026][Math.floor(Math.random() * 3)]

    papers.push({
      paper_id: `p_${i}`,
      school_id: `s_${i % 12}`,
      school_name: school,
      grade,
      subject,
      year,
      paper_type: type.value,
      paper_type_label: type.label,
      title: `${school}${grade}年级${subject === 'chinese' ? '语文' : subject === 'math' ? '数学' : '英语'}${type.label}`,
      district,
      level: level.value,
      level_label: level.label,
      question_count: Math.floor(Math.random() * 20) + 10,
      pdf_url: '',
      difficulty: difficulties[Math.floor(Math.random() * difficulties.length)],
      favorites: Math.floor(Math.random() * 500),
    })
  }
  return papers
}

// 生成模拟题目
export function generateMockQuestions(paperId: string, subject: string, count = 10): Question[] {
  const questions: Question[] = []
  const knowledgePoints: Record<string, string[]> = {
    chinese: ['字词积累', '阅读理解', '古诗词鉴赏', '作文表达', '语法修辞'],
    math: ['数与代数', '图形与几何', '统计与概率', '方程与不等式', '函数'],
    english: ['词汇语法', '阅读理解', '完形填空', '听力理解', '书面表达'],
  }

  for (let i = 0; i < count; i++) {
    const qTypes = [
      { value: 'choice', label: '选择题' },
      { value: 'fill', label: '填空题' },
      { value: 'judge', label: '判断题' },
      { value: 'short', label: '简答题' },
    ]
    const qType = qTypes[Math.floor(Math.random() * qTypes.length)]
    const kp = knowledgePoints[subject] || knowledgePoints.math

    questions.push({
      q_id: `${paperId}_q_${i}`,
      paper_id: paperId,
      subject,
      knowledge_point: kp[Math.floor(Math.random() * kp.length)],
      q_type: qType.value,
      q_type_label: qType.label,
      content: `这是第${i + 1}题的题目内容示例，请根据所学知识作答。`,
      options: qType.value === 'choice' ? ['A. 选项一', 'B. 选项二', 'C. 选项三', 'D. 选项四'] : undefined,
      standard_answer: qType.value === 'judge' ? '正确' : '示例答案',
      score: Math.floor(Math.random() * 10) + 5,
    })
  }
  return questions
}

// 生成模拟AI解析
export function generateMockAnalysis(qId: string): AIAnalysis {
  return {
    analysis_id: `a_${qId}`,
    q_id: qId,
    knowledge_text: '本题考察上海本地教材中的核心知识点，属于必须掌握的基础内容。',
    thinking_step: [
      '第一步：仔细阅读题目，提取已知条件和所求目标',
      '第二步：回忆相关知识点和公式定理',
      '第三步：建立解题思路，分步推导',
      '第四步：验证答案的合理性',
    ],
    standard_answer: '标准答案示例',
    error_tips: '常见易错点：计算时符号错误、忽略题目限制条件、单位不统一等。',
    similar_q_ids: [`sim_${qId}_1`, `sim_${qId}_2`, `sim_${qId}_3`],
  }
}

// 生成模拟错题记录
export function generateMockErrorRecords(studentId: string, count = 8): ErrorRecord[] {
  const tags = [
    { value: 'misread', label: '审题失误' },
    { value: 'calculation', label: '计算错误' },
    { value: 'forget', label: '知识点遗忘' },
    { value: 'composition', label: '作文失分' },
  ]
  const subjects = ['chinese', 'math', 'english']

  const records: ErrorRecord[] = []
  for (let i = 0; i < count; i++) {
    const subject = subjects[Math.floor(Math.random() * subjects.length)]
    const tag = tags[Math.floor(Math.random() * tags.length)]
    records.push({
      err_id: `err_${i}`,
      student_id: studentId,
      q_id: `q_${i}`,
      question: generateMockQuestions('paper_1', subject, 1)[0],
      wrong_tag: tag.value,
      wrong_tag_label: tag.label,
      create_time: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString(),
      is_mastered: Math.random() > 0.7,
    })
  }
  return records
}

// 生成模拟学习记录
export function generateMockStudyRecords(studentId: string, count = 5): StudyRecord[] {
  const records: StudyRecord[] = []
  for (let i = 0; i < count; i++) {
    records.push({
      record_id: `rec_${i}`,
      student_id: studentId,
      paper_id: `p_${i}`,
      paper_title: `模拟试卷 ${i + 1}`,
      cost_time: Math.floor(Math.random() * 60) + 20,
      finish_time: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString(),
      correct_rate: Math.floor(Math.random() * 40) + 60,
    })
  }
  return records
}

// Mock API 响应延迟
export function mockDelay(ms = 300): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}
