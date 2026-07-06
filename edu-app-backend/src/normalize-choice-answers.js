const db = require('./json-db')

const LETTERS = ['A', 'B', 'C', 'D']
let updatedAnswers = 0
let updatedTypes = 0

function stripOptionLabel(option) {
  return String(option).replace(/^[A-D][.．、]\s*/, '').trim()
}

function rebalanceOptions(options, answer, targetLetter) {
  const correctIndex = answer.charCodeAt(0) - 65
  const items = options.map((option, index) => ({
    text: stripOptionLabel(option),
    correct: index === correctIndex,
  }))
  const correct = items.find(item => item.correct)
  const wrongs = items.filter(item => !item.correct)
  const targetIndex = LETTERS.indexOf(targetLetter)
  const ordered = []

  for (let i = 0; i < LETTERS.length; i++) {
    ordered[i] = i === targetIndex ? correct : wrongs.shift()
  }

  return {
    options: ordered.map((item, index) => `${LETTERS[index]}. ${item.text}`),
    answer: targetLetter,
  }
}

function inferQuestionType(question) {
  if (question.options) return 'choice'
  const content = String(question.content || '')
  if (/_{2,}|横线|填空|填入|默写/.test(content)) return 'fill'
  return 'short'
}

db._sqlite.exec('BEGIN')
for (const q of db.all('questions')) {
  if (!q.options) {
    const qType = inferQuestionType(q)
    if (q.q_type !== qType) {
      db.update('questions', { q_id: q.q_id }, { q_type: qType })
      updatedTypes++
    }
    continue
  }

  let options
  try {
    options = JSON.parse(q.options)
  } catch (e) {
    if (q.q_type !== 'choice') {
      db.update('questions', { q_id: q.q_id }, { q_type: 'choice' })
      updatedTypes++
    }
    continue
  }

  if (!Array.isArray(options) || !/^[A-D]$/.test(q.standard_answer || '')) {
    if (q.q_type !== 'choice') {
      db.update('questions', { q_id: q.q_id }, { q_type: 'choice' })
      updatedTypes++
    }
    continue
  }

  const normalized = rebalanceOptions(options, q.standard_answer, LETTERS[updatedAnswers % LETTERS.length])
  db.update('questions', { q_id: q.q_id }, {
    q_type: 'choice',
    options: JSON.stringify(normalized.options),
    standard_answer: normalized.answer,
  })
  if (q.q_type !== 'choice') updatedTypes++
  updatedAnswers++
}
db._sqlite.exec('COMMIT')
db._sqlite.close()

console.log(`Choice answers normalized: ${updatedAnswers}`)
console.log(`Question types normalized: ${updatedTypes}`)
