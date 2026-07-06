const db = require('./json-db')
const { generateQuestion } = require('./seed-questions')

function insertSchools() {
  const schools = [
    { school_id: 'sch_1', name: '上海市实验小学', area: '黄浦区', level: 'first', stage: 'primary' },
    { school_id: 'sch_2', name: '上海师范大学第一附属小学', area: '徐汇区', level: 'first', stage: 'primary' },
    { school_id: 'sch_3', name: '上海市静安区第一中心小学', area: '静安区', level: 'first', stage: 'primary' },
    { school_id: 'sch_4', name: '上海市长宁区实验小学', area: '长宁区', level: 'first', stage: 'primary' },
    { school_id: 'sch_5', name: '上海市普陀区武宁路小学', area: '普陀区', level: 'second', stage: 'primary' },
    { school_id: 'sch_6', name: '上海市虹口区第三中心小学', area: '虹口区', level: 'second', stage: 'primary' },
    { school_id: 'sch_7', name: '上海市杨浦区打虎山路第一小学', area: '杨浦区', level: 'first', stage: 'primary' },
    { school_id: 'sch_8', name: '上海市浦东新区明珠小学', area: '浦东新区', level: 'first', stage: 'primary' },
    { school_id: 'sch_9', name: '上海市闵行区七宝镇明强小学', area: '闵行区', level: 'first', stage: 'primary' },
    { school_id: 'sch_10', name: '上海市宝山区实验小学', area: '宝山区', level: 'second', stage: 'primary' },
    { school_id: 'sch_11', name: '上海市格致初级中学', area: '黄浦区', level: 'first', stage: 'middle' },
    { school_id: 'sch_12', name: '上海市位育初级中学', area: '徐汇区', level: 'first', stage: 'middle' },
    { school_id: 'sch_13', name: '上海市市西初级中学', area: '静安区', level: 'first', stage: 'middle' },
    { school_id: 'sch_14', name: '上海市延安初级中学', area: '长宁区', level: 'first', stage: 'middle' },
    { school_id: 'sch_15', name: '上海市曹杨第二中学附属学校', area: '普陀区', level: 'second', stage: 'middle' },
    { school_id: 'sch_16', name: '上海市复兴初级中学', area: '虹口区', level: 'first', stage: 'middle' },
    { school_id: 'sch_17', name: '上海市兰生复旦中学', area: '杨浦区', level: 'first', stage: 'middle' },
    { school_id: 'sch_18', name: '上海市建平中学西校', area: '浦东新区', level: 'first', stage: 'middle' },
    { school_id: 'sch_19', name: '上海市莘松中学', area: '闵行区', level: 'second', stage: 'middle' },
    { school_id: 'sch_20', name: '上海市宝山实验学校', area: '宝山区', level: 'second', stage: 'middle' },
  ]
  const sqlite = db._sqlite
  sqlite.exec('BEGIN')
  const stmt = sqlite.prepare(`INSERT INTO schools (school_id, name, area, level, stage) VALUES (?, ?, ?, ?, ?)`)
  schools.forEach(s => stmt.run(s.school_id, s.name, s.area, s.level, s.stage))
  sqlite.exec('COMMIT')
  console.log('Schools seeded.')
}

function insertPapers() {
  const subjects = ['chinese', 'math', 'english']
  const subjectNames = { chinese: '语文', math: '数学', english: '英语' }
  const paperTypes = ['unit', 'midterm', 'final']
  const paperTypeNames = { unit: '单元测试', midterm: '期中考试', final: '期末考试' }
  const districts = ['黄浦区', '徐汇区', '静安区', '长宁区', '普陀区', '虹口区', '杨浦区', '浦东新区', '闵行区', '宝山区']
  const levels = ['first', 'second', 'district']
  const difficulties = ['简单', '中等', '较难']

  const schoolRows = db.all('schools')
  const primarySchools = schoolRows.filter(s => s.stage === 'primary')
  const middleSchools = schoolRows.filter(s => s.stage === 'middle')

  const sqlite = db._sqlite
  sqlite.exec('BEGIN')
  const stmt = sqlite.prepare(`INSERT INTO papers (paper_id, title, school_id, grade, subject, year, paper_type, difficulty, question_count, favorites, level, district, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)

  let paperCount = 0
  for (let grade = 1; grade <= 9; grade++) {
    const stage = grade <= 5 ? 'primary' : 'middle'
    const schools = stage === 'primary' ? primarySchools : middleSchools

    for (const subject of subjects) {
      for (const year of [2024, 2025, 2026]) {
        for (const ptype of paperTypes) {
          const school = schools[Math.floor(Math.random() * schools.length)]
          const district = districts[Math.floor(Math.random() * districts.length)]
          const level = levels[Math.floor(Math.random() * levels.length)]
          const difficulty = difficulties[Math.floor(Math.random() * difficulties.length)]
          const qCount = 8 + Math.floor(Math.random() * 12)
          const fav = Math.floor(Math.random() * 500)

          paperCount++
          stmt.run(`paper_${paperCount}`, `${year}年${school.area}${subjectNames[subject]}${paperTypeNames[ptype]}卷（${grade}年级）`, school.school_id, grade, subject, year, ptype, difficulty, qCount, fav, level, district, new Date().toISOString())
        }
      }
    }
  }
  sqlite.exec('COMMIT')
  console.log(`Papers seeded: ${paperCount}`)
}

function insertQuestions() {
  const papers = db.all('papers')
  const knowledgePoints = {
    chinese: ['字词积累', '阅读理解', '作文表达', '古诗词默写', '语法修辞', '标点符号', '段落概括'],
    math: ['整数运算', '分数运算', '小数运算', '方程求解', '几何图形', '应用题', '数据统计', '比例与百分数'],
    english: ['词汇辨析', '语法填空', '阅读理解', '完形填空', '听力理解', '书面表达', '句型转换'],
  }
  const qTypes = ['choice', 'fill', 'short']

  function inferQuestionType(question, fallbackType) {
    if (question.options) return 'choice'
    const content = String(question.content || '')
    if (/_{2,}|横线|填空|填入|默写/.test(content)) return 'fill'
    return ['choice', 'fill'].includes(fallbackType) ? 'short' : fallbackType
  }

  const sqlite = db._sqlite
  sqlite.exec('BEGIN')
  const stmt = sqlite.prepare(`INSERT INTO questions (q_id, paper_id, subject, knowledge_point, q_type, content, standard_answer, options, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)

  let qCount = 0
  for (const paper of papers) {
    const count = paper.question_count || 10
    for (let i = 1; i <= count; i++) {
      const kp = knowledgePoints[paper.subject][Math.floor(Math.random() * knowledgePoints[paper.subject].length)]
      const qt = qTypes[Math.floor(Math.random() * qTypes.length)]
      const qId = `q_${paper.paper_id}_${i}`

      const q = generateQuestion(paper.subject, kp, qt, i)
      const questionType = inferQuestionType(q, qt)
      stmt.run(qId, paper.paper_id, paper.subject, kp, questionType, q.content, q.answer, q.options, new Date().toISOString())
      qCount++
    }
  }
  sqlite.exec('COMMIT')
  console.log(`Questions seeded: ${qCount}`)
}

function insertAIAnalyses() {
  const questions = db.all('questions').slice(0, 200)
  const sqlite = db._sqlite
  sqlite.exec('BEGIN')
  const stmt = sqlite.prepare(`INSERT INTO ai_analyses (analysis_id, q_id, knowledge_text, thinking_step, error_tips, similar_q_ids) VALUES (?, ?, ?, ?, ?, ?)`)

  questions.forEach((q, i) => {
    stmt.run(
      `analysis_${i + 1}`,
      q.q_id,
      `本题考察${q.knowledge_point}，对应上海五四制教材第${Math.floor(Math.random() * 6) + 1}单元核心知识点。`,
      JSON.stringify([
        '第一步：审题，明确题目要求',
        `第二步：回忆${q.knowledge_point}相关公式/定理`,
        '第三步：逐步推导计算',
        '第四步：验证答案合理性',
      ]),
      '常见错误：忽略题目中的单位换算；计算过程中符号错误；未检查最终答案是否符合题意。',
      JSON.stringify([`q_similar_${i}_1`, `q_similar_${i}_2`, `q_similar_${i}_3`])
    )
  })
  sqlite.exec('COMMIT')
  console.log(`AI analyses seeded: ${questions.length}`)
}

insertSchools()
insertPapers()
insertQuestions()
insertAIAnalyses()
console.log('Seed completed.')
