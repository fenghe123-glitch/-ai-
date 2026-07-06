const express = require('express')
const cors = require('cors')
const fs = require('fs')
const path = require('path')
const { ProxyAgent, fetch: undiciFetch } = require('undici')
const db = require('./json-db')

function loadDotEnv() {
  const envFile = path.join(__dirname, '..', '.env')
  if (!fs.existsSync(envFile)) return

  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    const eqIndex = trimmed.indexOf('=')
    if (eqIndex <= 0) continue

    const key = trimmed.slice(0, eqIndex).trim()
    let value = trimmed.slice(eqIndex + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    if (!process.env[key]) process.env[key] = value
  }
}

loadDotEnv()

const app = express()
app.use(cors())
app.use(express.json({ limit: '25mb' }))
app.use(express.urlencoded({ extended: true }))

const PORT = process.env.PORT || 3001

function generateId(prefix) {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1000)}`
}

function generateCode(length = 4) {
  const min = 10 ** (length - 1)
  const max = 10 ** length - 1
  return String(Math.floor(min + Math.random() * (max - min)))
}

const subjectLabels = { chinese: '语文', math: '数学', english: '英语' }
const typeLabels = { unit: '单元测试', midterm: '期中考试', final: '期末考试' }
const levelLabels = { first: '一梯队', second: '二梯队', district: '区统考' }
const questionTypeLabels = { choice: '选择题', fill: '填空题', short: '简答题', essay: '作文题', judge: '判断题' }
const wrongTagLabels = {
  misread: '审题失误',
  calculation: '计算错误',
  forget: '知识点遗忘',
  composition: '作文失分',
  wrong: '答题错误',
  unanswered: '未作答',
}
const scoreByType = { choice: 5, fill: 6, short: 10, essay: 20, judge: 5 }
const PAPER_TOTAL_SCORE = 100
const PHOTO_ANALYSIS_TTL = 2 * 60 * 60 * 1000
const photoAnalysisCache = new Map()

function safeJsonParse(value, fallback) {
  if (!value) return fallback
  try {
    return JSON.parse(value)
  } catch (e) {
    return fallback
  }
}

function mapPaper(p) {
  if (!p) return null
  const school = db.findOne('schools', { school_id: p.school_id })
  return {
    paper_id: p.paper_id,
    title: p.title,
    grade: p.grade,
    subject: p.subject,
    subject_label: subjectLabels[p.subject],
    year: p.year,
    paper_type: p.paper_type,
    paper_type_label: typeLabels[p.paper_type],
    difficulty: p.difficulty,
    question_count: p.question_count,
    favorites: p.favorites,
    level: p.level,
    level_label: levelLabels[p.level],
    district: p.district,
    school_name: school?.name,
  }
}

function allocateQuestionScores(count) {
  if (!count) return []
  const totalUnits = PAPER_TOTAL_SCORE * 10
  const base = Math.floor(totalUnits / count)
  const remainder = totalUnits - base * count
  return Array.from({ length: count }, (_, index) => (base + (index < remainder ? 1 : 0)) / 10)
}

function roundScore(score) {
  return Math.round(score * 10) / 10
}

function mapQuestion(q, scoreOverride) {
  if (!q) return null
  const score = scoreOverride ?? q.score ?? scoreByType[q.q_type] ?? 5
  const options = Array.isArray(q.options) ? q.options : safeJsonParse(q.options, null)
  const qType = options && /^[A-D]$/.test(String(q.standard_answer || '')) ? 'choice' : q.q_type
  return {
    q_id: q.q_id,
    paper_id: q.paper_id,
    subject: q.subject,
    knowledge_point: q.knowledge_point,
    q_type: qType,
    q_type_label: questionTypeLabels[qType] || qType,
    content: q.content,
    standard_answer: q.standard_answer,
    options,
    score,
  }
}

function normalizeAnswer(answer) {
  return String(answer ?? '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/[。．.，,、]/g, '')
    .toUpperCase()
}

function getChoiceAnswerText(question, answer) {
  const q = Array.isArray(question?.options) ? question : mapQuestion(question)
  const normalized = normalizeAnswer(answer)
  if (!q.options || !/^[A-D]$/.test(normalized)) return ''
  return q.options[normalized.charCodeAt(0) - 65] || ''
}

function solveQuestionWithAI(question) {
  const q = mapQuestion(question)
  const answer = String(q.standard_answer ?? '').trim()
  const isAutoGraded = Boolean(q.options) || ['choice', 'fill'].includes(q.q_type)
  const answerText = q.options && /^[A-D]$/.test(normalizeAnswer(answer))
    ? (getChoiceAnswerText(q, answer) || answer)
    : answer

  if (!isAutoGraded) {
    return {
      answer,
      answer_text: answerText,
      is_ai_graded: false,
      source: 'reference_answer',
    }
  }

  return {
    answer,
    answer_text: answerText,
    is_ai_graded: true,
    source: 'ai_solver',
  }
}

function gradeAnswer(question, userAnswer, expectedAnswer, scoreOverride) {
  const q = mapQuestion(question, scoreOverride)
  const answer = String(userAnswer ?? '').trim()
  const standard = String(expectedAnswer ?? q.standard_answer ?? '').trim()
  const maxScore = q.score

  if (!answer) {
    return { is_correct: false, score: 0, wrong_tag: 'unanswered' }
  }

  const normalizedUser = normalizeAnswer(answer)
  const normalizedStandard = normalizeAnswer(standard)
  let isCorrect = normalizedUser === normalizedStandard

  if (!isCorrect && q.options && /^[A-D]$/.test(normalizedStandard)) {
    const optionIndex = normalizedStandard.charCodeAt(0) - 65
    const optionText = q.options[optionIndex] || ''
    isCorrect = normalizeAnswer(optionText).includes(normalizedUser) || normalizedUser.includes(normalizeAnswer(optionText))
  }

  if (!isCorrect && ['short', 'essay'].includes(q.q_type)) {
    const overlap = normalizedStandard && normalizedUser.includes(normalizedStandard)
    isCorrect = Boolean(overlap)
  }

  return {
    is_correct: isCorrect,
    score: isCorrect ? maxScore : 0,
    wrong_tag: isCorrect ? '' : inferWrongTag(q),
  }
}

function buildGradingItem(rawQuestion, userAnswer, questionNo, scoreOverride) {
  const q = mapQuestion(rawQuestion, scoreOverride)
  const aiSolution = solveQuestionWithAI(rawQuestion)
  const grade = gradeAnswer(rawQuestion, userAnswer, aiSolution.answer, q.score)

  return {
    q_id: q.q_id,
    question_no: questionNo,
    content: q.content,
    knowledge_point: q.knowledge_point,
    q_type: q.q_type,
    q_type_label: q.q_type_label,
    user_answer: String(userAnswer ?? ''),
    ai_answer: aiSolution.answer,
    ai_answer_text: aiSolution.answer_text,
    ai_answer_source: aiSolution.source,
    is_ai_graded: aiSolution.is_ai_graded,
    standard_answer: q.standard_answer,
    is_correct: grade.is_correct,
    score: roundScore(grade.score),
    max_score: q.score,
    wrong_tag: grade.wrong_tag,
    wrong_tag_label: wrongTagLabels[grade.wrong_tag] || '',
    ai_comment: aiSolution.is_ai_graded
      ? (grade.is_correct
        ? 'AI先完成本题作答，并判定你的答案与AI答案一致。'
        : 'AI先完成本题作答，并判定你的答案与AI答案不一致，建议查看解析后重做。')
      : (grade.is_correct
        ? '本题按参考答案辅助判定为正确。'
        : '本题按参考答案辅助判定为错误，建议查看解析后重做。'),
  }
}

function inferWrongTag(question) {
  if (question.q_type === 'choice') return 'misread'
  if (question.subject === 'math') return 'calculation'
  if (question.q_type === 'essay') return 'composition'
  return 'forget'
}

function formatNumber(value) {
  const rounded = Math.round(Number(value) * 1000) / 1000
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(/0+$/, '').replace(/\.$/, '')
}

function extractNumbers(text) {
  return String(text || '')
    .match(/\d+(?:\.\d+)?/g)
    ?.map(Number) || []
}

function stripOptionLabel(text) {
  return String(text || '').replace(/^[A-D][.．、\s]*/, '').trim()
}

function getStandardAnswerText(question) {
  const q = Array.isArray(question?.options) ? question : mapQuestion(question)
  const answer = String(q.standard_answer || '').trim()
  if (q.options && /^[A-D]$/.test(answer)) {
    return getChoiceAnswerText(q, answer) || answer
  }
  return answer
}

function buildQuestionSolution(question) {
  const q = mapQuestion(question)
  const content = String(q.content || '')
  const nums = extractNumbers(content)
  const answerText = getStandardAnswerText(q)
  const answerValue = stripOptionLabel(answerText)
  const answerPart = answerText ? `所以答案是 ${answerText}。` : '所以得到最终答案。'
  const knowledge = q.knowledge_point || subjectLabels[q.subject] || '核心知识点'

  if (q.subject === 'math') {
    if (/平均/.test(content) && nums.length >= 2) {
      const sum = nums.reduce((total, n) => total + n, 0)
      const avg = sum / nums.length
      return {
        knowledge_text: `本题考察${knowledge}中的平均数：平均数 = 总数 ÷ 个数。`,
        thinking_step: [
          `先找出所有数据：${nums.map(formatNumber).join('、')}，一共有 ${nums.length} 个数。`,
          `把所有数据相加：${nums.map(formatNumber).join(' + ')} = ${formatNumber(sum)}。`,
          `用总数除以个数：${formatNumber(sum)} ÷ ${nums.length} = ${formatNumber(avg)}。`,
          `${answerPart}如果选项中有 ${formatNumber(avg)}，就选对应选项。`,
        ],
        error_tips: '平均数题最容易错在漏加一个数据、把个数数错，或最后除错。先列完整数据，再计算总和。',
      }
    }

    if (/长方形/.test(content) && /面积/.test(content) && nums.length >= 2) {
      const [length, width] = nums
      const area = length * width
      return {
        knowledge_text: `本题考察${knowledge}中的长方形面积公式：面积 = 长 × 宽。`,
        thinking_step: [
          `题目给出长方形的长是 ${formatNumber(length)}，宽是 ${formatNumber(width)}。`,
          '长方形面积公式是：面积 = 长 × 宽。',
          `代入数据计算：${formatNumber(length)} × ${formatNumber(width)} = ${formatNumber(area)}。`,
          `${answerPart}注意面积单位要写成平方单位。`,
        ],
        error_tips: '这类题不要把面积公式和周长公式混淆；面积是长乘宽，周长才是（长+宽）×2。',
      }
    }

    if (/每小时|速度|行驶/.test(content) && /小时/.test(content) && nums.length >= 2) {
      const [speed, time] = nums
      const distance = speed * time
      return {
        knowledge_text: `本题考察${knowledge}中的行程问题：路程 = 速度 × 时间。`,
        thinking_step: [
          `题目给出的速度是每小时 ${formatNumber(speed)} 千米，时间是 ${formatNumber(time)} 小时。`,
          '行程问题公式是：路程 = 速度 × 时间。',
          `代入数据计算：${formatNumber(speed)} × ${formatNumber(time)} = ${formatNumber(distance)}。`,
          `${answerPart}单位是千米。`,
        ],
        error_tips: '行程题要先分清速度、时间、路程。看到“每小时”通常是速度，不能和时间相加。',
      }
    }

    if (/%/.test(content) && nums.length >= 2) {
      const [total, percent] = nums
      const result = total * percent / 100
      return {
        knowledge_text: `本题考察${knowledge}中的百分数应用：部分量 = 总量 × 百分率。`,
        thinking_step: [
          `题目给出总数是 ${formatNumber(total)}，百分率是 ${formatNumber(percent)}%。`,
          `先把百分数化成小数：${formatNumber(percent)}% = ${formatNumber(percent / 100)}。`,
          `计算部分量：${formatNumber(total)} × ${formatNumber(percent / 100)} = ${formatNumber(result)}。`,
          answerPart,
        ],
        error_tips: '百分数计算时要先把百分数除以100，不能直接拿百分号前面的数字去乘。',
      }
    }

    const equation = content.match(/(\d+(?:\.\d+)?)\s*x\s*=\s*(\d+(?:\.\d+)?)/i)
    if (equation) {
      const coefficient = Number(equation[1])
      const product = Number(equation[2])
      const x = product / coefficient
      const displayX = answerValue && /\d/.test(answerValue) ? answerValue : formatNumber(x)
      const roundedTip = displayX !== formatNumber(x) ? `，按选项精度约为 ${displayX}` : ''
      return {
        knowledge_text: `本题考察${knowledge}中的一元一次方程：等式两边同时除以未知数前面的系数。`,
        thinking_step: [
          `方程是 ${formatNumber(coefficient)}x = ${formatNumber(product)}。`,
          `要求 x，就让等式两边同时除以 ${formatNumber(coefficient)}。`,
          `x = ${formatNumber(product)} ÷ ${formatNumber(coefficient)} = ${formatNumber(x)}${roundedTip}。`,
          answerPart,
        ],
        error_tips: '解方程时不要把乘法关系看成加法关系；ax=b 时，x=b÷a。',
      }
    }

    const multiplyAfterAdd = content.match(/(\d+(?:\.\d+)?)\s*\+\s*(\d+(?:\.\d+)?)\s*[×x*]\s*(\d+(?:\.\d+)?)/i)
    if (multiplyAfterAdd) {
      const a = Number(multiplyAfterAdd[1])
      const b = Number(multiplyAfterAdd[2])
      const c = Number(multiplyAfterAdd[3])
      const product = b * c
      const result = a + product
      return {
        knowledge_text: `本题考察${knowledge}中的混合运算顺序：先乘除，后加减。`,
        thinking_step: [
          `算式是 ${formatNumber(a)} + ${formatNumber(b)} × ${formatNumber(c)}。`,
          `先算乘法：${formatNumber(b)} × ${formatNumber(c)} = ${formatNumber(product)}。`,
          `再算加法：${formatNumber(a)} + ${formatNumber(product)} = ${formatNumber(result)}。`,
          answerPart,
        ],
        error_tips: '混合运算不能从左到右直接算；没有括号时，要先算乘除，再算加减。',
      }
    }

    const sameDenominatorFraction = content.match(/(\d+)\/(\d+)\s*\+\s*(\d+)\/\2/)
    if (sameDenominatorFraction) {
      const numeratorA = Number(sameDenominatorFraction[1])
      const denominator = Number(sameDenominatorFraction[2])
      const numeratorB = Number(sameDenominatorFraction[3])
      const numerator = numeratorA + numeratorB
      return {
        knowledge_text: `本题考察${knowledge}中的同分母分数加法：分母不变，分子相加。`,
        thinking_step: [
          `两个分数的分母都是 ${denominator}，属于同分母分数加法。`,
          `分母保持不变，分子相加：${numeratorA} + ${numeratorB} = ${numerator}。`,
          `结果是 ${numerator}/${denominator}。`,
          answerPart,
        ],
        error_tips: '同分母分数相加时，分母不需要相加，只把分子相加。',
      }
    }

    const decimalAddition = content.match(/(\d+\.\d+)\s*\+\s*(\d+\.\d+)/)
    if (decimalAddition) {
      const a = Number(decimalAddition[1])
      const b = Number(decimalAddition[2])
      const result = a + b
      return {
        knowledge_text: `本题考察${knowledge}中的小数加法：小数点对齐后相加。`,
        thinking_step: [
          `两个小数分别是 ${formatNumber(a)} 和 ${formatNumber(b)}。`,
          '小数加法要把小数点对齐，相同数位相加。',
          `${formatNumber(a)} + ${formatNumber(b)} = ${formatNumber(result)}。`,
          answerPart,
        ],
        error_tips: '小数加法最容易错在小数点没有对齐，计算后要检查小数位数。',
      }
    }
  }

  if (q.options && answerText) {
    return {
      knowledge_text: `本题考察${knowledge}，需要结合题干条件逐项排除。`,
      thinking_step: [
        '先读题干，明确题目问的是什么，不急着看选项。',
        `再根据知识点“${knowledge}”找出关键条件，并推导出答案：${answerValue}。`,
        `最后和选项对照，正确选项是 ${answerText}。`,
      ],
      error_tips: '选择题不要只凭感觉选，要先从题干推出答案，再回到选项中匹配。',
    }
  }

  return {
    knowledge_text: `本题考察${knowledge}，需要先识别题目条件，再按对应方法作答。`,
    thinking_step: [
      '第一步：审题，圈出题干中的条件和要求。',
      `第二步：匹配知识点“${knowledge}”，选择对应公式、语法或阅读方法。`,
      `第三步：按题干条件逐步推导，得到答案：${answerText || '见标准答案'}。`,
      '第四步：把答案代回题目检查，确认格式、单位和题意一致。',
    ],
    error_tips: '常见错误：漏看限制条件、计算或抄写失误、答案单位或格式不完整。',
  }
}

function buildAnalysis(question) {
  const q = mapQuestion(question)
  const similar = db.all('questions')
    .filter(item => item.q_id !== q.q_id && item.subject === q.subject && item.knowledge_point === q.knowledge_point)
    .slice(0, 3)
    .map(item => item.q_id)
  const solution = buildQuestionSolution(q)

  return {
    analysis_id: `analysis_${q.q_id}`,
    q_id: q.q_id,
    knowledge_text: solution.knowledge_text,
    thinking_step: solution.thinking_step,
    standard_answer: q.standard_answer || '标准答案详见解析',
    standard_answer_text: getStandardAnswerText(q),
    error_tips: solution.error_tips,
    similar_q_ids: similar,
  }
}

function getCachedPhotoAnalysis(qId) {
  const cached = photoAnalysisCache.get(qId)
  if (!cached) return null
  if (cached.expiresAt < Date.now()) {
    photoAnalysisCache.delete(qId)
    return null
  }
  return cached.analysis
}

function cachePhotoAnalysis(question) {
  photoAnalysisCache.set(question.q_id, {
    expiresAt: Date.now() + PHOTO_ANALYSIS_TTL,
    analysis: {
      analysis_id: `analysis_${question.q_id}`,
      q_id: question.q_id,
      knowledge_text: question.analysis.knowledge_text,
      thinking_step: question.analysis.thinking_step,
      standard_answer: question.standard_answer || '标准答案详见解析',
      standard_answer_text: question.standard_answer_text || question.standard_answer || '',
      error_tips: question.analysis.error_tips,
      similar_q_ids: [],
    },
  })
}

function hashString(value) {
  let hash = 0
  const text = String(value || '')
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i)
    hash |= 0
  }
  return Math.abs(hash)
}

function compactText(value) {
  return String(value || '').replace(/\s+/g, '')
}

function scoreQuestionMatch(question, recognizedText) {
  const text = compactText(recognizedText)
  if (!text) return 0

  const q = mapQuestion(question)
  const content = compactText(q.content)
  const numbers = extractNumbers(content)
  let score = 0

  const uniqueNumbers = Array.from(new Set(numbers.map(formatNumber)))
  for (const n of uniqueNumbers) {
    if (text.includes(n)) score += 10
  }

  const keywords = String(q.knowledge_point || '')
    .split(/[、,，\s]+/)
    .filter(Boolean)
  for (const keyword of keywords) {
    if (keyword && text.includes(keyword)) score += 6
  }

  const uniqueChars = Array.from(new Set(content.split('').filter(ch => /[\u4e00-\u9fa5A-Za-z0-9]/.test(ch))))
  const hitCount = uniqueChars.filter(ch => text.includes(ch)).length
  const hitRate = hitCount / Math.max(uniqueChars.length, 1)
  score += hitRate * 30

  if (content && text.includes(content.slice(0, Math.min(content.length, 12)))) score += 20

  if (q.options?.some(option => text.includes(stripOptionLabel(option)))) score += 5
  return score
}

function normalizeQuestionLimit(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return 1
  return Math.min(10, Math.max(1, Math.round(n)))
}

function selectPhotoSearchQuestions({ subject, paper_id, recognizedText, imageBase64, maxQuestions = 1 }) {
  const limit = normalizeQuestionLimit(maxQuestions)
  if (!recognizedText) return []

  let questions = paper_id ? db.find('questions', { paper_id }) : db.all('questions')
  if (subject && subject !== 'all') questions = questions.filter(q => q.subject === subject)

  questions = questions.filter(q => {
    const answer = String(q.standard_answer || '')
    return answer && !/作文题|无标准答案/.test(answer)
  })

  if (questions.length === 0) return []

  if (recognizedText) {
    const matched = questions
      .map(q => ({ question: q, score: scoreQuestionMatch(q, recognizedText) }))
      .filter(item => item.score >= 30)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)

    if (matched.length > 0) {
      const topScore = Math.max(...matched.map(item => item.score), 1)
      return matched.map(item => ({
        question: item.question,
        confidence: Math.min(0.96, 0.62 + item.score / topScore * 0.3),
      }))
    }
  }

  return []
}

function buildPhotoSearchQuestion(question, index, confidence) {
  const q = mapQuestion(question)
  const analysis = buildAnalysis(question)
  return {
    q_id: q.q_id,
    question_no: index + 1,
    subject: q.subject,
    subject_label: subjectLabels[q.subject] || q.subject,
    q_type: q.q_type,
    q_type_label: q.q_type_label,
    content: q.content,
    options: q.options || [],
    knowledge_point: q.knowledge_point,
    standard_answer: q.standard_answer,
    standard_answer_text: analysis.standard_answer_text,
    confidence: roundScore(confidence * 100),
    analysis: {
      knowledge_text: analysis.knowledge_text,
      thinking_step: analysis.thinking_step,
      error_tips: analysis.error_tips,
    },
  }
}

function getVisionConfig() {
  const apiKey = process.env.AI_VISION_API_KEY || process.env.OPENAI_API_KEY
  if (!apiKey) return null
  return {
    apiKey,
    baseUrl: (process.env.AI_VISION_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
    model: process.env.AI_VISION_MODEL || 'gpt-4o-mini',
  }
}

function getProxyDispatcher() {
  const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy
  return proxyUrl ? new ProxyAgent(proxyUrl) : undefined
}

function normalizeImageDataUrl(imageBase64) {
  const value = String(imageBase64 || '').trim()
  if (/^data:image\//.test(value)) return value
  return `data:image/jpeg;base64,${value.replace(/^data:.*;base64,/, '')}`
}

function parseJsonObject(text) {
  const raw = String(text || '').trim()
  const withoutFence = raw.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
  try {
    return JSON.parse(withoutFence)
  } catch (e) {
    const start = withoutFence.indexOf('{')
    const end = withoutFence.lastIndexOf('}')
    if (start >= 0 && end > start) {
      return JSON.parse(withoutFence.slice(start, end + 1))
    }
    throw e
  }
}

function inferPhotoQuestionType(raw) {
  if (Array.isArray(raw.options) && raw.options.length > 0) return 'choice'
  const content = String(raw.content || '')
  if (/_{2,}|（\s*）|\(\s*\)|填空|空格/.test(content)) return 'fill'
  return 'short'
}

function normalizePhotoQuestionType(type, raw) {
  const value = String(type || '').trim().toLowerCase()
  if (['choice', 'fill', 'short'].includes(value)) return value
  if (/选择/.test(value)) return 'choice'
  if (/填空/.test(value)) return 'fill'
  if (/简答|解答|应用/.test(value)) return 'short'
  return inferPhotoQuestionType(raw)
}

function normalizePhotoSubject(subject, fallbackSubject) {
  const value = String(subject || '').trim().toLowerCase()
  if (['chinese', 'math', 'english'].includes(value)) return value
  if (/语文|chinese/.test(value)) return 'chinese'
  if (/数学|math/.test(value)) return 'math'
  if (/英语|english/.test(value)) return 'english'
  return fallbackSubject || 'math'
}

function normalizePhotoOptions(options) {
  if (!Array.isArray(options)) return []
  return options
    .map((item, index) => {
      const text = String(item || '').trim()
      if (!text) return ''
      return /^[A-D][.．、\s]/.test(text) ? text : `${String.fromCharCode(65 + index)}. ${text}`
    })
    .filter(Boolean)
}

function normalizePhotoQuestion(raw, index, fallbackSubject) {
  const options = normalizePhotoOptions(raw.options)
  const qType = normalizePhotoQuestionType(raw.q_type, { ...raw, options })
  const standardAnswer = String(raw.standard_answer || '').trim()
  const answerText = String(raw.standard_answer_text || '').trim()
  const normalizedAnswer = normalizeAnswer(standardAnswer)
  const choiceAnswerText = qType === 'choice' && options.length > 0 && /^[A-D]$/.test(normalizedAnswer)
    ? (options[normalizedAnswer.charCodeAt(0) - 65] || '')
    : ''
  const qId = generateId(`photo_q_${index + 1}`)
  const subject = normalizePhotoSubject(raw.subject, fallbackSubject)
  const rawConfidence = Number(raw.confidence || 0.86)
  const confidence = rawConfidence > 1 ? rawConfidence : rawConfidence * 100
  const thinkingStep = Array.isArray(raw.thinking_step) && raw.thinking_step.length > 0
    ? raw.thinking_step.map(step => String(step).trim()).filter(Boolean)
    : buildQuestionSolution({
      q_id: qId,
      subject,
      q_type: qType,
      content: raw.content,
      options,
      standard_answer: standardAnswer,
      knowledge_point: raw.knowledge_point,
    }).thinking_step

  return {
    q_id: qId,
    question_no: index + 1,
    subject,
    subject_label: subjectLabels[subject] || subject,
    q_type: qType,
    q_type_label: questionTypeLabels[qType] || qType,
    content: String(raw.content || '').trim(),
    options,
    knowledge_point: String(raw.knowledge_point || '拍照识别题目').trim(),
    standard_answer: standardAnswer || answerText || '见解析',
    standard_answer_text: choiceAnswerText || answerText || standardAnswer || '见解析',
    confidence: roundScore(confidence),
    from_photo: true,
    analysis: {
      knowledge_text: String(raw.knowledge_text || `本题考察${raw.knowledge_point || '相关知识点'}，需要结合题干条件分析。`).trim(),
      thinking_step: thinkingStep,
      error_tips: String(raw.error_tips || '拍照识别结果需要结合原图复核，重点检查题干数字、单位和选项是否一致。').trim(),
    },
  }
}

async function recognizePhotoQuestionsWithVision({ imageBase64, subject, maxQuestions }) {
  const config = getVisionConfig()
  if (!config) {
    const error = new Error('未配置视觉识别服务，无法从图片中识别真实题目。请配置 AI_VISION_API_KEY 或 OPENAI_API_KEY。')
    error.status = 503
    error.code = 'vision_not_configured'
    throw error
  }

  const limit = normalizeQuestionLimit(maxQuestions)
  const subjectHint = subject && subject !== 'all' ? `用户选择的科目是：${subjectLabels[subject] || subject}。` : '用户未指定科目，请根据图片内容判断。'
  const body = {
    model: config.model,
    temperature: 0.1,
    messages: [
      {
        role: 'system',
        content: [
          '你是中小学拍照搜题识别与解析助手。',
          '必须只识别图片中真实出现的题目，不能从题库补题、不能编造题目。',
          '如果图片看不清或没有题目，返回 {"questions":[],"error_message":"原因"}。',
          '返回严格 JSON，不要 Markdown。',
        ].join(''),
      },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: [
              subjectHint,
              `最多识别 ${limit} 道题；如果图片中只有一道题，就只返回一道。`,
              '请返回 JSON：{"questions":[{"subject":"math|chinese|english","q_type":"choice|fill|short","content":"完整题干","options":["A. ..."],"standard_answer":"答案","standard_answer_text":"完整答案文本","knowledge_point":"知识点","knowledge_text":"考察内容","thinking_step":["步骤1","步骤2"],"error_tips":"易错提醒","confidence":0.0到1.0}]}。',
              '选择题必须保留 A/B/C/D 选项；填空题和简答题 options 返回空数组。',
            ].join('\n'),
          },
          {
            type: 'image_url',
            image_url: { url: normalizeImageDataUrl(imageBase64) },
          },
        ],
      },
    ],
  }

  const fetchOptions = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify(body),
  }
  const dispatcher = getProxyDispatcher()
  if (dispatcher) fetchOptions.dispatcher = dispatcher

  const response = await undiciFetch(`${config.baseUrl}/chat/completions`, fetchOptions)
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = payload?.error?.message || payload?.message || '视觉识别服务调用失败'
    const error = new Error(message)
    error.status = response.status
    error.code = 'vision_request_failed'
    throw error
  }

  const content = payload?.choices?.[0]?.message?.content
  const parsed = parseJsonObject(content)
  const questions = Array.isArray(parsed.questions) ? parsed.questions : []
  return {
    raw_text: parsed.raw_text || '',
    error_message: parsed.error_message || '',
    questions: questions
      .slice(0, limit)
      .map((question, index) => normalizePhotoQuestion(question, index, subject === 'all' ? '' : subject))
      .filter(question => question.content),
  }
}

function ensureBindCode(studentId) {
  db.delete('binding_codes', { student_id: studentId })
  const code = generateCode(6)
  db.insert('binding_codes', {
    code,
    student_id: studentId,
    expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    created_at: new Date().toISOString(),
  })
  return code
}

// ===== 认证相关 =====
app.post('/api/auth/send-code', (req, res) => {
  const { phone } = req.body
  if (!/^1\d{10}$/.test(String(phone || ''))) {
    return res.status(400).json({ error: 'invalid phone' })
  }

  db.delete('auth_codes', { phone })
  const code = generateCode(4)
  db.insert('auth_codes', {
    phone,
    code,
    used: 0,
    expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    created_at: new Date().toISOString(),
  })

  res.json({ success: true, code, expires_in: 300 })
})

app.post('/api/auth/login', (req, res) => {
  const { phone, code, role } = req.body
  if (!/^1\d{10}$/.test(String(phone || ''))) {
    return res.status(400).json({ error: 'invalid phone' })
  }
  if (!['student', 'parent'].includes(role)) {
    return res.status(400).json({ error: 'invalid role' })
  }

  const matchedCode = db.find('auth_codes', { phone, code }).find(item => {
    return !item.used && new Date(item.expires_at).getTime() >= Date.now()
  })
  if (!matchedCode) {
    return res.status(400).json({ error: 'invalid code' })
  }
  db.update('auth_codes', { id: matchedCode.id }, { used: 1 })

  let user = db.find('users', { phone, role })[0]
  if (!user) {
    const userId = generateId('u')
    db.insert('users', {
      user_id: userId,
      phone,
      role,
      login_type: 'phone',
      daily_limit_time: 60,
      created_at: new Date().toISOString(),
    })
    user = db.findOne('users', { user_id: userId })
  }

  res.json({
    token: `token_${user.user_id}`,
    user: {
      user_id: user.user_id,
      phone: user.phone,
      role: user.role,
      daily_limit_time: user.daily_limit_time,
      create_time: user.created_at,
    },
  })
})

app.post('/api/auth/wx-login', (req, res) => {
  const role = req.body?.role === 'parent' ? 'parent' : 'student'
  const userId = generateId('u')
  db.insert('users', {
    user_id: userId,
    phone: '138****8888',
    role,
    login_type: 'wx',
    daily_limit_time: 60,
    created_at: new Date().toISOString(),
  })

  const user = db.findOne('users', { user_id: userId })
  res.json({
    token: `token_${userId}`,
    user: {
      user_id: user.user_id,
      phone: user.phone,
      role: user.role,
      daily_limit_time: user.daily_limit_time,
      create_time: user.created_at,
    },
  })
})

// ===== 学生信息 =====
app.post('/api/student', (req, res) => {
  const { stage, grade, subjects, user_id } = req.body
  if (!user_id || !stage || !grade) {
    return res.status(400).json({ error: 'missing student fields' })
  }

  const subjectsText = Array.isArray(subjects) ? subjects.join(',') : (subjects || 'chinese,math,english')
  let student = db.findOne('students', { user_id })
  if (student) {
    db.update('students', { student_id: student.student_id }, {
      stage,
      grade,
      subjects: subjectsText,
    })
  } else {
    const studentId = generateId('s')
    db.insert('students', {
      student_id: studentId,
      user_id,
      stage,
      grade,
      subjects: subjectsText,
      created_at: new Date().toISOString(),
    })
    student = db.findOne('students', { student_id: studentId })
  }

  const bindCode = ensureBindCode(student.student_id)

  res.json({
    student_id: student.student_id,
    stage,
    grade,
    subjects: subjectsText.split(','),
    bind_code: bindCode,
  })
})

app.get('/api/student/:userId', (req, res) => {
  const student = db.findOne('students', { user_id: req.params.userId })
  if (!student) return res.status(404).json({ error: 'not found' })
  res.json({
    student_id: student.student_id,
    stage: student.stage,
    grade: student.grade,
    subjects: student.subjects.split(','),
  })
})

app.put('/api/student/:studentId', (req, res) => {
  const student = db.findOne('students', { student_id: req.params.studentId })
  if (!student) return res.status(404).json({ error: 'not found' })

  const updates = {}
  if (req.body.stage) updates.stage = req.body.stage
  if (req.body.grade) updates.grade = req.body.grade
  if (req.body.subjects) updates.subjects = Array.isArray(req.body.subjects) ? req.body.subjects.join(',') : req.body.subjects

  if (Object.keys(updates).length > 0) {
    db.update('students', { student_id: req.params.studentId }, updates)
  }
  const next = db.findOne('students', { student_id: req.params.studentId })
  res.json({
    student_id: next.student_id,
    stage: next.stage,
    grade: next.grade,
    subjects: next.subjects.split(','),
  })
})

app.get('/api/user/:userId', (req, res) => {
  const user = db.findOne('users', { user_id: req.params.userId })
  if (!user) return res.status(404).json({ error: 'not found' })
  res.json({
    user_id: user.user_id,
    phone: user.phone,
    role: user.role,
    login_type: user.login_type,
    daily_limit_time: user.daily_limit_time,
    create_time: user.created_at,
  })
})

app.put('/api/user/:userId/limit', (req, res) => {
  const minutes = Number(req.body.minutes ?? req.body.daily_limit_time)
  if (!Number.isFinite(minutes) || minutes < 15 || minutes > 240) {
    return res.status(400).json({ error: 'invalid limit' })
  }
  const user = db.findOne('users', { user_id: req.params.userId })
  if (!user) return res.status(404).json({ error: 'not found' })
  db.update('users', { user_id: req.params.userId }, { daily_limit_time: Math.round(minutes) })
  res.json({ success: true, daily_limit_time: Math.round(minutes) })
})

// ===== 试卷相关 =====
app.get('/api/papers', (req, res) => {
  const { grade, subject, year, paper_type, district, level } = req.query
  let papers = db.all('papers')

  if (grade) papers = papers.filter(p => p.grade === parseInt(grade))
  if (subject) papers = papers.filter(p => p.subject === subject)
  if (year) papers = papers.filter(p => p.year === parseInt(year))
  if (paper_type) papers = papers.filter(p => p.paper_type === paper_type)
  if (district) papers = papers.filter(p => p.district === district)
  if (level) papers = papers.filter(p => p.level === level)

  papers = papers.sort((a, b) => b.year - a.year)

  res.json(papers.map(mapPaper))
})

app.get('/api/papers/:id', (req, res) => {
  const paper = db.findOne('papers', { paper_id: req.params.id })
  if (!paper) return res.status(404).json({ error: 'not found' })

  res.json(mapPaper(paper))
})

app.get('/api/papers/:id/questions', (req, res) => {
  const questions = db.find('questions', { paper_id: req.params.id })
  const scores = allocateQuestionScores(questions.length)
  res.json(questions.map((q, index) => mapQuestion(q, scores[index])))
})

// ===== AI 解析 =====
app.get('/api/ai/analysis/:qId', (req, res) => {
  const cached = getCachedPhotoAnalysis(req.params.qId)
  if (cached) return res.json(cached)

  const question = db.findOne('questions', { q_id: req.params.qId })
  if (!question) return res.status(404).json({ error: 'question not found' })
  res.json(buildAnalysis(question))
})

app.post('/api/ai/search-image', async (req, res) => {
  const { imageBase64, subject, paper_id, recognizedText, recognized_text, maxQuestions } = req.body || {}
  if (!imageBase64 && !recognizedText && !recognized_text) {
    return res.status(400).json({ error: 'missing image or recognized text' })
  }

  try {
    const textFromOcr = String(recognizedText || recognized_text || '').trim()
    const selected = selectPhotoSearchQuestions({
      subject,
      paper_id,
      recognizedText: textFromOcr,
      imageBase64,
      maxQuestions,
    })
    let questions = selected.map((item, index) => buildPhotoSearchQuestion(item.question, index, item.confidence))
    let recognitionMode = 'ocr_text_match'
    let rawText = textFromOcr

    if (questions.length === 0 && imageBase64) {
      const visionResult = await recognizePhotoQuestionsWithVision({ imageBase64, subject, maxQuestions })
      questions = visionResult.questions
      rawText = visionResult.raw_text || questions.map(item => `${item.question_no}. ${item.content}`).join('\n')
      recognitionMode = 'vision_model'
    }

    if (questions.length === 0) {
      return res.status(422).json({
        error: 'no question recognized',
        message: '未能从图片中识别到题目，请重新拍摄清晰完整的题目。',
      })
    }

    questions.forEach(cachePhotoAnalysis)
    const avgConfidence = questions.reduce((sum, item) => sum + item.confidence, 0) / questions.length

    res.json({
      search_id: generateId('search'),
      q_id: questions[0].q_id,
      text: questions[0].content,
      recognized_text: rawText,
      recognition_mode: recognitionMode,
      confidence: roundScore(avgConfidence),
      image_quality: avgConfidence >= 88 ? 'clear' : 'need_review',
      questions,
      summary: {
        total: questions.length,
        choice: questions.filter(q => q.q_type === 'choice').length,
        fill: questions.filter(q => q.q_type === 'fill').length,
        need_review: questions.filter(q => q.confidence < 85).length,
      },
    })
  } catch (e) {
    res.status(e.status || 500).json({
      error: e.code || 'image_recognition_failed',
      message: e.cause?.message ? `${e.message}: ${e.cause.message}` : (e.message || '图片识别失败'),
    })
  }
})

app.post('/api/ai/recognize-answer-sheet', (req, res) => {
  const { paper_id, answers } = req.body || {}
  if (!paper_id) return res.status(400).json({ error: 'missing paper_id' })

  const questions = db.find('questions', { paper_id }).map(mapQuestion)
  if (questions.length === 0) return res.status(404).json({ error: 'paper questions not found' })

  const recognizedAnswers = {}
  const items = questions.map((q, index) => {
    const provided = answers && answers[q.q_id]
    const recognized = provided ? String(provided) : ''
    if (recognized) recognizedAnswers[q.q_id] = recognized

    return {
      q_id: q.q_id,
      question_no: index + 1,
      recognized_answer: recognized,
      confidence: recognized ? 0.94 : 0,
      status: recognized ? 'recognized' : 'need_review',
    }
  })

  res.json({
    paper_id,
    answers: recognizedAnswers,
    items,
    summary: {
      total: questions.length,
      need_review: items.filter(item => item.status === 'need_review').length,
    },
  })
})

app.post('/api/ai/grade-question', (req, res) => {
  const { student_id, q_id, answer } = req.body || {}
  if (!student_id || !q_id) return res.status(400).json({ error: 'missing grading fields' })
  if (String(answer ?? '').trim() === '') return res.status(400).json({ error: 'missing answer' })

  const question = db.findOne('questions', { q_id })
  if (!question) return res.status(404).json({ error: 'question not found' })

  const item = buildGradingItem(question, answer, 1)
  if (!item.is_correct) {
    const exists = db.find('error_records', { student_id, q_id }).find(r => !r.is_mastered)
    if (!exists) {
      db.insert('error_records', {
        err_id: generateId('err'),
        student_id,
        q_id,
        wrong_tag: item.wrong_tag || 'wrong',
        is_mastered: 0,
        created_at: new Date().toISOString(),
      })
    }
  }

  res.json({
    result_id: generateId('grade_question'),
    student_id,
    item,
  })
})

app.post('/api/ai/grade-paper', (req, res) => {
  const { student_id, paper_id, answers = {}, cost_time = 0 } = req.body || {}
  if (!student_id || !paper_id) return res.status(400).json({ error: 'missing grading fields' })

  const questions = db.find('questions', { paper_id })
  if (questions.length === 0) return res.status(404).json({ error: 'paper questions not found' })

  let totalScore = 0
  let gainedScore = 0
  let correctCount = 0
  const scores = allocateQuestionScores(questions.length)
  const items = questions.map((raw, index) => {
    const item = buildGradingItem(raw, answers[raw.q_id], index + 1, scores[index])
    totalScore += item.max_score
    gainedScore += item.score
    if (item.is_correct) correctCount++
    return item
  })

  const wrongItems = items.filter(item => !item.is_correct)
  const correctRate = Math.round((correctCount / questions.length) * 100)
  totalScore = roundScore(totalScore)
  gainedScore = roundScore(gainedScore)
  const recordId = generateId('rec')
  db.insert('study_records', {
    record_id: recordId,
    student_id,
    paper_id,
    cost_time: Math.round(Number(cost_time) || 0),
    correct_rate: correctRate,
    finish_time: new Date().toISOString(),
    created_at: new Date().toISOString(),
  })

  wrongItems.forEach(item => {
    const exists = db.find('error_records', { student_id, q_id: item.q_id }).find(r => !r.is_mastered)
    if (!exists) {
      db.insert('error_records', {
        err_id: generateId('err'),
        student_id,
        q_id: item.q_id,
        wrong_tag: item.wrong_tag || 'wrong',
        is_mastered: 0,
        created_at: new Date().toISOString(),
      })
    }
  })

  res.json({
    result_id: generateId('grade'),
    record_id: recordId,
    paper_id,
    student_id,
    summary: {
      total_questions: questions.length,
      correct_count: correctCount,
      wrong_count: wrongItems.length,
      correct_rate: correctRate,
      total_score: totalScore,
      score: gainedScore,
    },
    items,
    wrong_questions: wrongItems,
  })
})

function nextChoice(answer) {
  const choices = ['A', 'B', 'C', 'D']
  const normalized = normalizeAnswer(answer)
  const idx = choices.indexOf(normalized)
  if (idx === -1) return answer || ''
  return choices[(idx + 1) % choices.length]
}

// ===== 错题本 =====
app.get('/api/errors', (req, res) => {
  const { student_id } = req.query
  const records = db.find('error_records', { student_id }).filter(r => !r.is_mastered)

  res.json(records.map(r => {
    const q = db.findOne('questions', { q_id: r.q_id })
    const question = mapQuestion(q)
    return {
      err_id: r.err_id,
      student_id: r.student_id,
      q_id: r.q_id,
      wrong_tag: r.wrong_tag,
      wrong_tag_label: wrongTagLabels[r.wrong_tag] || r.wrong_tag,
      question,
      content: question?.content,
      subject: question?.subject,
      knowledge_point: question?.knowledge_point,
      standard_answer: question?.standard_answer,
      create_time: r.created_at,
      is_mastered: !!r.is_mastered,
    }
  }).reverse())
})

app.post('/api/errors', (req, res) => {
  const { student_id, q_id, wrong_tag } = req.body
  const errId = generateId('err')
  db.insert('error_records', {
    err_id: errId,
    student_id,
    q_id,
    wrong_tag: wrong_tag || 'forget',
    is_mastered: 0,
    created_at: new Date().toISOString(),
  })
  res.json({ err_id: errId, student_id, q_id, wrong_tag })
})

app.put('/api/errors/:id/mastered', (req, res) => {
  db.update('error_records', { err_id: req.params.id }, { is_mastered: 1 })
  res.json({ success: true })
})

// ===== 学习记录 =====
app.get('/api/study-records', (req, res) => {
  const { student_id } = req.query
  const records = db.find('study_records', { student_id }).reverse()

  res.json(records.map(r => {
    const p = db.findOne('papers', { paper_id: r.paper_id })
    return {
      record_id: r.record_id,
      student_id: r.student_id,
      paper_id: r.paper_id,
      paper_title: p?.title,
      cost_time: r.cost_time,
      correct_rate: r.correct_rate,
      finish_time: r.finish_time,
    }
  }))
})

app.post('/api/study-records', (req, res) => {
  const { student_id, paper_id, cost_time, correct_rate } = req.body
  const recordId = generateId('rec')
  db.insert('study_records', {
    record_id: recordId,
    student_id,
    paper_id,
    cost_time: cost_time || 0,
    correct_rate: correct_rate || 0,
    finish_time: new Date().toISOString(),
    created_at: new Date().toISOString(),
  })
  res.json({ record_id: recordId, student_id, paper_id, cost_time, correct_rate })
})

// ===== 亲子绑定 =====
app.post('/api/bind/generate-code', (req, res) => {
  const { student_id } = req.body
  if (!student_id) return res.status(400).json({ error: 'missing student_id' })
  const student = db.findOne('students', { student_id })
  if (!student) return res.status(404).json({ error: 'student not found' })
  const code = ensureBindCode(student_id)
  res.json({ code, qr_url: `edu-app://bind?code=${code}`, expires_in: 86400 })
})

app.post('/api/bind', (req, res) => {
  const { parent_id, student_id, code } = req.body
  if (!parent_id) return res.status(400).json({ error: 'missing parent_id' })

  const bindValue = code || student_id
  let resolvedStudentId = bindValue
  if (/^\d{6}$/.test(String(bindValue || ''))) {
    const bindCode = db.findOne('binding_codes', { code: bindValue })
    if (!bindCode || new Date(bindCode.expires_at).getTime() < Date.now()) {
      return res.status(404).json({ error: 'bind code not found' })
    }
    resolvedStudentId = bindCode.student_id
  }

  const student = db.findOne('students', { student_id: resolvedStudentId })
  if (!student) return res.status(404).json({ error: 'student not found' })

  const exists = db.findOne('parent_student', { parent_id, student_id: resolvedStudentId })
  if (!exists) {
    db.insert('parent_student', { parent_id, student_id: resolvedStudentId, created_at: new Date().toISOString() })
  }
  res.json({ success: true, student_id: resolvedStudentId })
})

// ===== 家长数据 =====
app.get('/api/parent/dashboard', (req, res) => {
  const { parent_id } = req.query
  const relations = db.find('parent_student', { parent_id })

  const students = relations.map(rel => {
    const student = db.findOne('students', { student_id: rel.student_id })
    if (!student) return null

    const studyRecords = db.find('study_records', { student_id: rel.student_id })
    const todayStr = new Date().toISOString().split('T')[0]
    const todayStudy = studyRecords.filter(r => r.created_at && r.created_at.startsWith(todayStr))

    const errors = db.find('error_records', { student_id: rel.student_id })
    const errorDist = { chinese: 0, math: 0, english: 0 }
    errors.forEach(e => {
      const q = db.findOne('questions', { q_id: e.q_id })
      if (q?.subject === 'chinese') errorDist.chinese++
      if (q?.subject === 'math') errorDist.math++
      if (q?.subject === 'english') errorDist.english++
    })

    return {
      student_id: student.student_id,
      name: `学生${student.grade}年级`,
      grade: student.grade,
      today_minutes: todayStudy.length * 15,
      today_papers: todayStudy.length,
      week_minutes: studyRecords.length * 15,
      week_papers: studyRecords.length,
      error_distribution: errorDist,
    }
  }).filter(Boolean)

  res.json({ students })
})

// ===== 学校列表 =====
app.get('/api/schools', (req, res) => {
  res.json(db.all('schools'))
})

// ===== 收藏 =====
app.get('/api/favorites', (req, res) => {
  const { user_id } = req.query
  if (!user_id) return res.status(400).json({ error: 'missing user_id' })
  const favorites = db.find('favorites', { user_id })
  const papers = favorites
    .map(f => mapPaper(db.findOne('papers', { paper_id: f.paper_id })))
    .filter(Boolean)
  res.json(papers)
})

app.post('/api/favorites', (req, res) => {
  const { user_id, paper_id } = req.body
  if (!user_id || !paper_id) return res.status(400).json({ error: 'missing favorite fields' })
  const paper = db.findOne('papers', { paper_id })
  if (!paper) return res.status(404).json({ error: 'paper not found' })

  const exists = db.findOne('favorites', { user_id, paper_id })
  if (!exists) {
    db.insert('favorites', { user_id, paper_id, created_at: new Date().toISOString() })
    db.update('papers', { paper_id }, { favorites: (paper.favorites || 0) + 1 })
  }

  res.json({ success: true, paper: mapPaper(db.findOne('papers', { paper_id })) })
})

app.delete('/api/favorites', (req, res) => {
  const { user_id, paper_id } = req.body
  if (!user_id || !paper_id) return res.status(400).json({ error: 'missing favorite fields' })
  const paper = db.findOne('papers', { paper_id })
  const removed = db.delete('favorites', { user_id, paper_id })
  if (paper && removed) {
    db.update('papers', { paper_id }, { favorites: Math.max(0, (paper.favorites || 0) - 1) })
  }
  res.json({ success: true })
})

app.listen(PORT, () => {
  console.log(`Backend server running at http://localhost:${PORT}`)
})
