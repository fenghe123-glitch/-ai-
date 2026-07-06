const { DatabaseSync } = require('node:sqlite')
const path = require('path')

const DB_FILE = path.join(__dirname, '..', 'data.db')
const sqlite = new DatabaseSync(DB_FILE)
sqlite.exec('PRAGMA journal_mode = WAL')
sqlite.exec('PRAGMA busy_timeout = 5000')

function initTables() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS auth_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT NOT NULL,
      code TEXT NOT NULL,
      used INTEGER DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    )
  `)
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT UNIQUE NOT NULL,
      phone TEXT,
      role TEXT NOT NULL CHECK(role IN ('student','parent')),
      login_type TEXT DEFAULT 'phone',
      daily_limit_time INTEGER DEFAULT 60,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    )
  `)
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL,
      stage TEXT NOT NULL CHECK(stage IN ('primary','middle')),
      grade INTEGER NOT NULL CHECK(grade BETWEEN 1 AND 9),
      subjects TEXT DEFAULT 'chinese,math,english',
      created_at TEXT DEFAULT (datetime('now','localtime'))
    )
  `)
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS parent_student (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parent_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      UNIQUE(parent_id, student_id)
    )
  `)
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS schools (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      school_id TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      area TEXT NOT NULL,
      level TEXT NOT NULL CHECK(level IN ('first','second','district')),
      stage TEXT NOT NULL CHECK(stage IN ('primary','middle'))
    )
  `)
  sqlite.exec(`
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
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      q_id TEXT UNIQUE NOT NULL,
      paper_id TEXT,
      subject TEXT NOT NULL,
      knowledge_point TEXT,
      q_type TEXT NOT NULL CHECK(q_type IN ('choice','fill','short')),
      content TEXT NOT NULL,
      standard_answer TEXT,
      options TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    )
  `)
  sqlite.exec(`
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
  sqlite.exec(`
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
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      paper_id TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      UNIQUE(user_id, paper_id)
    )
  `)
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS binding_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      student_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    )
  `)
  sqlite.exec(`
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
  console.log('SQLite tables initialized.')
}

initTables()

function buildWhere(where) {
  const keys = Object.keys(where)
  if (keys.length === 0) return { clause: '', params: [] }
  const clause = 'WHERE ' + keys.map(k => `${k} = ?`).join(' AND ')
  const params = keys.map(k => where[k])
  return { clause, params }
}

function buildSet(updates) {
  const keys = Object.keys(updates)
  const clause = keys.map(k => `${k} = ?`).join(', ')
  const params = keys.map(k => updates[k])
  return { clause, params }
}

function rowToObj(row) {
  if (!row) return null
  const obj = {}
  for (const key of Object.keys(row)) {
    obj[key] = row[key]
  }
  return obj
}

const api = {
  insert(table, row) {
    const keys = Object.keys(row)
    const cols = keys.join(', ')
    const placeholders = keys.map(() => '?').join(', ')
    const stmt = sqlite.prepare(`INSERT INTO ${table} (${cols}) VALUES (${placeholders})`)
    stmt.run(...keys.map(k => row[k]))
    return row
  },

  find(table, where = {}) {
    const { clause, params } = buildWhere(where)
    const stmt = sqlite.prepare(`SELECT * FROM ${table} ${clause}`)
    return stmt.all(...params).map(rowToObj)
  },

  findOne(table, where = {}) {
    return this.find(table, where)[0] || null
  },

  update(table, where, updates) {
    const { clause: wClause, params: wParams } = buildWhere(where)
    const { clause: sClause, params: sParams } = buildSet(updates)
    const stmt = sqlite.prepare(`UPDATE ${table} SET ${sClause} ${wClause}`)
    const result = stmt.run(...sParams, ...wParams)
    return result?.changes ?? 1
  },

  delete(table, where) {
    const { clause, params } = buildWhere(where)
    const stmt = sqlite.prepare(`DELETE FROM ${table} ${clause}`)
    const result = stmt.run(...params)
    return result?.changes ?? 0
  },

  all(table) {
    const stmt = sqlite.prepare(`SELECT * FROM ${table}`)
    return stmt.all().map(rowToObj)
  },

  count(table, where = {}) {
    const { clause, params } = buildWhere(where)
    const stmt = sqlite.prepare(`SELECT COUNT(*) as cnt FROM ${table} ${clause}`)
    const row = stmt.get(...params)
    return row ? row.cnt : 0
  },

  _sqlite: sqlite,
}

module.exports = api
