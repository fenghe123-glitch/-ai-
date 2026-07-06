<template>
  <view class="parent-page">
    <!-- 顶部 Header -->
    <view class="parent-header">
      <view class="header-top">
        <text class="header-title">家长中心</text>
        <view class="header-action" v-if="isLoggedIn" @click="onLogout">
          <text class="action-icon">🚪</text>
          <text class="action-text">退出</text>
        </view>
        <view class="header-action" v-else @click="goToLogin">
          <text class="action-icon">👤</text>
          <text class="action-text">登录</text>
        </view>
      </view>
      <view class="header-user">
        <view class="user-avatar">
          <text class="avatar-text">👨</text>
        </view>
        <view class="user-info">
          <text class="user-phone">{{ userPhone || '未登录' }}</text>
          <text class="user-role">{{ isLoggedIn ? '家长账号' : '请先登录' }}</text>
        </view>
      </view>
    </view>

    <!-- 绑定学生 -->
    <view class="bind-section" v-if="!hasStudent">
      <view class="bind-card">
        <text class="bind-icon">🔗</text>
        <text class="bind-title">绑定学生账号</text>
        <text class="bind-desc">查看孩子学习数据，管控学习时长</text>
        <button class="btn-bind" @click="goToBind">{{ isLoggedIn ? '去绑定' : '去登录' }}</button>
      </view>
    </view>

    <!-- 学习概览 -->
    <view class="section" v-if="hasStudent">
      <text class="section-title">今日学习概览</text>
      <view class="overview-card">
        <view class="overview-item">
          <text class="overview-num">{{ todayMinutes }}</text>
          <text class="overview-label">学习时长(分)</text>
        </view>
        <view class="overview-divider"></view>
        <view class="overview-item">
          <text class="overview-num">{{ todayPapers }}</text>
          <text class="overview-label">完成试卷(份)</text>
        </view>
      </view>
    </view>

    <!-- 本周学习趋势 -->
    <view class="section" v-if="hasStudent">
      <text class="section-title">本周学习趋势</text>
      <view class="trend-card">
        <view class="trend-chart">
          <view
            v-for="(day, idx) in weekData"
            :key="idx"
            class="trend-bar"
          >
            <view class="bar-track">
              <view class="bar-fill" :style="{ height: day.percent + '%' }"></view>
            </view>
            <text class="bar-label">{{ day.label }}</text>
          </view>
        </view>
        <view class="trend-summary">
          <text class="summary-text">本周累计学习 {{ weekMinutes }} 分钟，完成 {{ weekPapers }} 份试卷</text>
        </view>
      </view>
    </view>

    <!-- 薄弱知识点 -->
    <view class="section" v-if="hasStudent">
      <text class="section-title">薄弱知识点 TOP5</text>
      <view class="weak-card">
        <view
          v-for="(item, idx) in weakPoints"
          :key="idx"
          class="weak-item"
        >
          <text class="weak-rank" :class="{ top: idx < 3 }">{{ idx + 1 }}</text>
          <text class="weak-name">{{ item.name }}</text>
          <view class="weak-bar">
            <view class="weak-fill" :style="{ width: item.percent + '%' }"></view>
          </view>
          <text class="weak-count">{{ item.count }}次</text>
        </view>
      </view>
    </view>

    <!-- 错题分布 -->
    <view class="section" v-if="hasStudent">
      <text class="section-title">错题分布</text>
      <view class="distribution-card">
        <view class="dist-item">
          <view class="dist-icon" style="background: #ff6b6b;">文</view>
          <text class="dist-name">语文</text>
          <text class="dist-count">{{ errorDist.chinese }}道</text>
        </view>
        <view class="dist-item">
          <view class="dist-icon" style="background: #2b7efb;">数</view>
          <text class="dist-name">数学</text>
          <text class="dist-count">{{ errorDist.math }}道</text>
        </view>
        <view class="dist-item">
          <view class="dist-icon" style="background: #51cf66;">英</view>
          <text class="dist-name">英语</text>
          <text class="dist-count">{{ errorDist.english }}道</text>
        </view>
      </view>
    </view>

    <!-- 功能列表 -->
    <view class="section">
      <text class="section-title">功能设置</text>
      <view class="menu-card">
        <view class="menu-item" @click="setTimeLimit">
          <view class="menu-left">
            <text class="menu-icon">⏱️</text>
            <text class="menu-name">每日学习时长限制</text>
          </view>
          <view class="menu-right">
            <text class="menu-value">{{ timeLimit }}分钟</text>
            <text class="menu-arrow">›</text>
          </view>
        </view>
        <view class="menu-item" @click="viewReports">
          <view class="menu-left">
            <text class="menu-icon">📊</text>
            <text class="menu-name">学习周报推送</text>
          </view>
          <view class="menu-right">
            <text class="menu-arrow">›</text>
          </view>
        </view>
        <view class="menu-item" @click="manageGrade">
          <view class="menu-left">
            <text class="menu-icon">⚙️</text>
            <text class="menu-name">年级管理</text>
          </view>
          <view class="menu-right">
            <text class="menu-arrow">›</text>
          </view>
        </view>
        <view class="menu-item" @click="goToFavorites">
          <view class="menu-left">
            <text class="menu-icon">★</text>
            <text class="menu-name">我的收藏</text>
          </view>
          <view class="menu-right">
            <text class="menu-arrow">›</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 退出登录 -->
    <view class="section logout-section" v-if="isLoggedIn">
      <button class="btn-logout" @click="onLogout">退出登录</button>
    </view>

    <!-- 底部留白，避免被 tabBar 遮挡 -->
    <view class="bottom-safe"></view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getParentDashboard, getUserInfo, updateTimeLimit } from '@/services/api'
import { storage, USER_KEY, STUDENT_KEY, TOKEN_KEY } from '@/utils/storage'

const isLoggedIn = ref(false)
const hasStudent = ref(false)
const todayMinutes = ref(0)
const todayPapers = ref(0)
const weekMinutes = ref(0)
const weekPapers = ref(0)
const timeLimit = ref(60)
const userPhone = ref('')

const weekData = ref([
  { label: '一', percent: 0 },
  { label: '二', percent: 0 },
  { label: '三', percent: 0 },
  { label: '四', percent: 0 },
  { label: '五', percent: 0 },
  { label: '六', percent: 0 },
  { label: '日', percent: 0 },
])

const weakPoints = ref([
  { name: '暂无数据', count: 0, percent: 0 },
])

const errorDist = ref({
  chinese: 0,
  math: 0,
  english: 0,
})

onShow(async () => {
  resetParentData()
  const user = storage.get<{ phone?: string; user_id?: string }>(USER_KEY)
  const token = storage.get<string>(TOKEN_KEY)
  isLoggedIn.value = Boolean(user?.user_id && token)

  if (!isLoggedIn.value) return

  if (user?.phone) {
    const p = String(user.phone)
    userPhone.value = p.length >= 7 ? p.slice(0, 3) + '****' + p.slice(-4) : p
  }

  // 从后端加载学习时长限制
  if (user?.user_id) {
    try {
      const u = await getUserInfo(user.user_id)
      if (u?.daily_limit_time !== undefined) timeLimit.value = u.daily_limit_time
    } catch (e) { /* ignore */ }
  }

  try {
    const res = await getParentDashboard(user!.user_id!)
    hasStudent.value = !!(res.students && res.students.length > 0)
    if (hasStudent.value) {
      const s = res.students[0]
      todayMinutes.value = s.today_minutes ?? 0
      todayPapers.value = s.today_papers ?? 0
      weekMinutes.value = s.week_minutes ?? 0
      weekPapers.value = s.week_papers ?? 0
      errorDist.value = s.error_distribution ?? { chinese: 0, math: 0, english: 0 }
    }
  } catch (e) {
    console.log('load dashboard error')
  }
})

function resetParentData() {
  isLoggedIn.value = false
  hasStudent.value = false
  todayMinutes.value = 0
  todayPapers.value = 0
  weekMinutes.value = 0
  weekPapers.value = 0
  timeLimit.value = 60
  userPhone.value = ''
  errorDist.value = { chinese: 0, math: 0, english: 0 }
}

function goToBind() {
  if (!isLoggedIn.value) {
    goToLogin()
    return
  }
  uni.navigateTo({ url: '/pages/parent/bind' })
}

function goToLogin() {
  uni.navigateTo({ url: '/pages/login/login' })
}

function setTimeLimit() {
  const limits = [30, 45, 60, 90, 120]
  const itemList = limits.map(l => `${l}分钟`)

  uni.showModal({
    title: '设置每日学习时长限制',
    content: '请选择每日学习时长上限：\n' + itemList.join(' / '),
    success: (res) => {
      if (res.confirm) {
        uni.showActionSheet({
          itemList,
          success: async (r: any) => {
            timeLimit.value = limits[r.tapIndex]
            const user = storage.get<{ user_id?: string }>(USER_KEY)
            if (user?.user_id) {
              try {
                await updateTimeLimit(user.user_id, timeLimit.value)
              } catch (e) {
                uni.showToast({ title: '保存失败', icon: 'none' })
                return
              }
            }
            uni.showToast({ title: `已设置为${timeLimit.value}分钟`, icon: 'success' })
          },
        })
      }
    },
  })
}

function viewReports() {
  uni.showToast({ title: '周报推送已开启', icon: 'success' })
}

function manageGrade() {
  uni.navigateTo({ url: '/pages/login/grade-select' })
}

function goToFavorites() {
  uni.navigateTo({ url: '/pages/paper/favorites' })
}

function onLogout() {
  uni.showModal({
    title: '确认退出',
    content: '确定要退出登录吗？',
    success: (res) => {
      if (res.confirm) {
        storage.remove(USER_KEY)
        storage.remove(STUDENT_KEY)
        storage.remove(TOKEN_KEY)
        uni.showToast({ title: '已退出登录', icon: 'success' })
        setTimeout(() => {
          uni.reLaunch({ url: '/pages/login/login' })
        }, 1000)
      }
    },
  })
}
</script>

<style scoped>
.parent-page {
  min-height: 100vh;
  background: var(--color-bg-page);
  padding-bottom: 110px;
}

/* 顶部 Header */
.parent-header {
  background: linear-gradient(135deg, var(--color-primary), #e85535);
  padding: 48px 16px 24px;
  color: #fff;
  border-radius: 0 0 var(--radius-xl) var(--radius-xl);
  box-shadow: 0 8px 24px rgba(255, 107, 74, 0.22);
}

.header-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.header-title {
  font-size: 20px;
  font-weight: 700;
}

.header-action {
  display: flex;
  align-items: center;
  gap: 4px;
  background: rgba(255, 255, 255, 0.2);
  padding: 6px 14px;
  border-radius: 999px;
  cursor: pointer;
}

.action-icon {
  font-size: 14px;
}

.action-text {
  font-size: 13px;
}

.header-user {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.user-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.user-phone {
  font-size: 16px;
  font-weight: 600;
}

.user-role {
  font-size: 12px;
  background: rgba(255, 255, 255, 0.2);
  padding: 2px 10px;
  border-radius: 999px;
  width: fit-content;
}

/* 通用 Section */
.section {
  padding: 0 16px;
  margin-top: 16px;
}

.section-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-bottom: 10px;
  display: block;
}

/* 绑定学生 */
.bind-section {
  padding: 16px;
  margin-top: 8px;
}

.bind-card {
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  padding: 32px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: var(--shadow-card);
}

.bind-icon {
  font-size: 40px;
  margin-bottom: 12px;
}

.bind-title {
  font-size: 17px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-bottom: 6px;
}

.bind-desc {
  font-size: 13px;
  color: var(--color-text-secondary);
  margin-bottom: 20px;
}

.btn-bind {
  width: 160px;
  height: 44px;
  background: linear-gradient(135deg, var(--color-primary), #e85535);
  color: #fff;
  border-radius: var(--radius-lg);
  font-size: 15px;
  font-weight: 600;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 18px rgba(255, 107, 74, 0.3);
}

/* 学习概览 */
.overview-card {
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  padding: 24px 20px;
  display: flex;
  align-items: center;
  box-shadow: var(--shadow-card);
}

.overview-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.overview-num {
  font-size: 36px;
  font-weight: 800;
  color: var(--color-primary);
  line-height: 1;
}

.overview-label {
  font-size: 13px;
  color: var(--color-text-secondary);
}

.overview-divider {
  width: 1px;
  height: 40px;
  background: rgba(255, 107, 74, 0.15);
}

/* 本周趋势 */
.trend-card {
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  padding: 20px 16px 16px;
  box-shadow: var(--shadow-card);
}

.trend-chart {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  height: 140px;
  padding: 0 4px;
  margin-bottom: 16px;
}

.trend-bar {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1;
  gap: 8px;
}

.bar-track {
  width: 20px;
  height: 100px;
  background: var(--color-primary-bg);
  border-radius: 10px;
  position: relative;
  overflow: hidden;
}

.bar-fill {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: linear-gradient(180deg, var(--color-primary), #e85535);
  border-radius: 10px;
  min-height: 4px;
  transition: height 0.3s;
}

.bar-label {
  font-size: 12px;
  color: var(--color-text-secondary);
}

.trend-summary {
  text-align: center;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 107, 74, 0.08);
}

.summary-text {
  font-size: 13px;
  color: var(--color-text-secondary);
}

/* 薄弱知识点 */
.weak-card {
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  padding: 8px 16px;
  box-shadow: var(--shadow-card);
}

.weak-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid rgba(255, 107, 74, 0.06);
}

.weak-item:last-child {
  border-bottom: none;
}

.weak-rank {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--color-bg-page);
  color: var(--color-text-secondary);
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.weak-rank.top {
  background: #FFF0EC;
  color: var(--color-primary);
}

.weak-name {
  font-size: 14px;
  color: var(--color-text-primary);
  width: 70px;
  flex-shrink: 0;
}

.weak-bar {
  flex: 1;
  height: 8px;
  background: var(--color-bg-page);
  border-radius: 4px;
  overflow: hidden;
}

.weak-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--color-primary), #FF9A76);
  border-radius: 4px;
}

.weak-count {
  font-size: 12px;
  color: var(--color-text-secondary);
  width: 40px;
  text-align: right;
  flex-shrink: 0;
}

/* 错题分布 */
.distribution-card {
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  padding: 16px;
  display: flex;
  gap: 10px;
  box-shadow: var(--shadow-card);
}

.dist-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 8px;
  background: var(--color-bg-page);
  border-radius: var(--radius-lg);
  gap: 6px;
}

.dist-icon {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 16px;
  font-weight: 700;
}

.dist-name {
  font-size: 13px;
  color: var(--color-text-secondary);
}

.dist-count {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-primary);
}

/* 功能菜单 */
.menu-card {
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  padding: 0 16px;
  box-shadow: var(--shadow-card);
}

.menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 0;
  border-bottom: 1px solid rgba(255, 107, 74, 0.06);
  cursor: pointer;
}

.menu-item:last-child {
  border-bottom: none;
}

.menu-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.menu-icon {
  font-size: 20px;
}

.menu-name {
  font-size: 15px;
  color: var(--color-text-primary);
}

.menu-right {
  display: flex;
  align-items: center;
  gap: 4px;
}

.menu-value {
  font-size: 13px;
  color: var(--color-text-secondary);
}

.menu-arrow {
  font-size: 18px;
  color: var(--color-text-tertiary);
}

/* 退出登录 */
.logout-section {
  margin-top: 24px;
  margin-bottom: 8px;
}

.btn-logout {
  width: 100%;
  height: 48px;
  background: var(--color-bg-card);
  color: var(--color-primary);
  border-radius: var(--radius-lg);
  font-size: 15px;
  font-weight: 600;
  border: 1px solid rgba(255, 107, 74, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.bottom-safe {
  height: 20px;
}
</style>
