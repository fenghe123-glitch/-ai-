const PREFIX = 'edu_app_'

export const storage = {
  set<T>(key: string, value: T) {
    try {
      uni.setStorageSync(PREFIX + key, JSON.stringify(value))
    } catch (e) {
      console.error('Storage set error:', e)
    }
  },

  get<T>(key: string, defaultValue?: T): T | undefined {
    try {
      const data = uni.getStorageSync(PREFIX + key)
      return data ? JSON.parse(data) : defaultValue
    } catch (e) {
      console.error('Storage get error:', e)
      return defaultValue
    }
  },

  remove(key: string) {
    try {
      uni.removeStorageSync(PREFIX + key)
    } catch (e) {
      console.error('Storage remove error:', e)
    }
  },

  clear() {
    try {
      uni.clearStorageSync()
    } catch (e) {
      console.error('Storage clear error:', e)
    }
  },
}

export const USER_KEY = 'user_info'
export const STUDENT_KEY = 'student_info'
export const TOKEN_KEY = 'token'
