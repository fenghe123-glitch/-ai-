const Database = require('better-sqlite3')
const path = require('path')

const dbPath = path.join(__dirname, '..', 'data.db')
const db = new Database(dbPath)

db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

function initTables() {
  // 用户表
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT UNIQUE NOT NULL,
      phone TEXT UNIQUE,
      role TEXT NOT NULL CHECK(role IN ('student','parent')),
      login_type TEXT DEFAULT 'phone',
      daily_limit_time INTEGER DEFAULT 60,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    )
  `)

  // 学生信息表
  db.exec(`
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL,
      stage TEXT NOT NULL CHECK(stage IN ('primary','middle')),
      grade INTEGER NOT NULL CHECK(grade BETWEEN 1 AND 9),
      subjects TEXT DEFAULT 'chinese,math,english',
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (user_id) REFERENCES users(user_id)
    )
  `)

  // 亲子绑定关系表
  db.exec(`
    CREATE TABLE IF NOT EXISTS parent_student (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parent_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      UNIQUE(parent_id, student_id)
    )
  `)

  // 上海学校库
  db.exec(`
    CREATE TABLE IF NOT EXISTS schools (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      school_id TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      area TEXT NOT NULL,
      level TEXT NOT NULL CHECK(level IN ('first','second','district')),
      stage TEXT NOT NULL CHECK(stage IN ('primary','middle'))
    )
  `)

  // 试卷表
  db.exec(`
    CREATE TABLE IF NOT EXISTS papers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      paper_id TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      school_id TEXT,
      grade INTEGER NOT NULL CHECK(grade BETWEEN 1 AND 9),
      subject TEXT NOT NULL CHECK(subject IN ('chinese','math','english')),
      year INTEGER NOT NULL,
      paper_type TEXT NOT NULL CHECK(paper_type IN ('unit','midterm','final')),
      difficulty TEXT DEFAULT '中等',
      question_count INTEGER DEFAULT 0,
      favorites INTEGER DEFAULT 0,
      level TEXT DEFAULT 'district',
      district TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    )
  `)

  // 题目表
  db.exec(`
    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      q_id TEXT UNIQUE NOT NULL,
      paper_id TEXT,
      subject TEXT NOT NULL,
      knowledge_point TEXT,
      q_type TEXT NOT NULL CHECK(q_type IN ('choice','fill','short','essay')),
      content TEXT NOT NULL,
      standard_answer TEXT,
      options TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    )
  `)

  // AI解析表
  db.exec(`
    CREATE TABLE IF NOT EXISTS ai_analyses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      analysis_id TEXT UNIQUE NOT NULL,
      q_id TEXT NOT NULL,
      knowledge_text TEXT,
      thinking_step TEXT,
      error_tips TEXT,
      similar_q_ids TEXT
    )
  `)

  // 错题记录表
  db.exec(`
    CREATE TABLE IF NOT EXISTS error_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      err_id TEXT UNIQUE NOT NULL,
      student_id TEXT NOT NULL,
      q_id TEXT NOT NULL,
      wrong_tag TEXT DEFAULT 'forget',
      is_mastered INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    )
  `)

  // 学习记录表
  db.exec(`
    CREATE TABLE IF NOT EXISTS study_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      record_id TEXT UNIQUE NOT NULL,
      student_id TEXT NOT NULL,
      paper_id TEXT NOT NULL,
      cost_time INTEGER DEFAULT 0,
      correct_rate INTEGER DEFAULT 0,
      finish_time TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    )
  `)

  console.log('Database tables initialized.')
}

initTables()

module.exports = db
