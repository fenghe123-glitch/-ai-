<template>
  <view class="paper-list-page">
    <!-- 顶部筛选栏 -->
    <view class="filter-bar">
      <scroll-view scroll-x class="filter-scroll">
        <view class="filter-chips">
          <view
            v-for="filter in activeFilters"
            :key="filter.key"
            class="filter-chip"
          >
            {{ filter.label }}
            <text class="chip-close" @click="removeFilter(filter.key)">×</text>
          </view>
          <view class="filter-btn" @click="showFilterPanel = true">
            <text class="filter-icon">🔍</text>
            筛选
          </view>
        </view>
      </scroll-view>
    </view>

    <!-- 试卷列表 -->
    <view class="paper-list">
      <view
        v-for="paper in papers"
        :key="paper.paper_id"
        class="paper-card"
        @click="goToDetail(paper.paper_id)"
      >
        <view class="paper-main">
          <view class="paper-top">
            <text class="paper-title">{{ paper.title }}</text>
            <text class="paper-level" :class="paper.level">{{ paper.level_label }}</text>
          </view>
          <view class="paper-meta">
            <text class="meta-tag">{{ paper.year }}年</text>
            <text class="meta-tag">{{ paper.paper_type_label }}</text>
            <text class="meta-tag">{{ paper.district }}</text>
            <text class="meta-tag">{{ paper.question_count }}题</text>
          </view>
          <view class="paper-bottom">
            <text class="difficulty-badge" :class="paper.difficulty">{{ paper.difficulty }}</text>
            <view class="paper-actions">
              <text class="action-text">{{ paper.done_count || 0 }}人已做</text>
              <text class="fav-btn" @click.stop="toggleFav(paper.paper_id)">
                {{ isFav(paper.paper_id) ? '★' : '☆' }}
              </text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <view class="empty-state" v-if="papers.length === 0">
      <text class="empty-icon">📚</text>
      <text class="empty-text">暂无对应上海本地试卷</text>
      <text class="empty-tip">请尝试调整筛选条件</text>
    </view>

    <!-- 筛选面板 -->
    <view class="filter-mask" v-if="showFilterPanel" @click.stop>
      <view class="filter-panel" @click.stop>
        <view class="panel-header">
          <text class="panel-title">筛选条件</text>
          <text class="panel-clear" @click="clearFilters">清空</text>
        </view>

        <scroll-view scroll-y class="panel-body">
          <view class="filter-group">
            <text class="group-label">年级</text>
            <view class="option-group">
              <view
                v-for="g in allGrades"
                :key="g"
                class="option-item"
                :class="{ active: filters.grade === g }"
                @click.stop="filters.grade = filters.grade === g ? undefined : g"
              >
                {{ g }}年级
              </view>
            </view>
          </view>

          <view class="filter-group">
            <text class="group-label">科目</text>
            <view class="option-group">
              <view
                v-for="sub in subjects"
                :key="sub.value"
                class="option-item"
                :class="{ active: filters.subject === sub.value }"
                @click.stop="toggleSubject(sub.value)"
              >
                {{ sub.label }}
              </view>
            </view>
          </view>

          <view class="filter-group">
            <text class="group-label">年份</text>
            <view class="option-group">
              <view
                v-for="y in years"
                :key="y"
                class="option-item"
                :class="{ active: filters.year === y }"
                @click.stop="filters.year = filters.year === y ? undefined : y"
              >
                {{ y }}年
              </view>
            </view>
          </view>

          <view class="filter-group">
            <text class="group-label">试卷类型</text>
            <view class="option-group">
              <view
                v-for="t in paperTypes"
                :key="t.value"
                class="option-item"
                :class="{ active: filters.paper_type === t.value }"
                @click.stop="filters.paper_type = filters.paper_type === t.value ? undefined : t.value"
              >
                {{ t.label }}
              </view>
            </view>
          </view>

          <view class="filter-group">
            <text class="group-label">行政区</text>
            <view class="option-group">
              <view
                v-for="d in districts"
                :key="d"
                class="option-item"
                :class="{ active: filters.district === d }"
                @click.stop="filters.district = filters.district === d ? undefined : d"
              >
                {{ d }}
              </view>
            </view>
          </view>

          <view class="filter-group">
            <text class="group-label">学校梯队</text>
            <view class="option-group">
              <view
                v-for="l in schoolLevels"
                :key="l.value"
                class="option-item"
                :class="{ active: filters.level === l.value }"
                @click.stop="filters.level = filters.level === l.value ? undefined : l.value"
              >
                {{ l.label }}
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="panel-footer">
          <button class="btn-confirm" @click="applyFilters">确认筛选</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import {
  SUBJECTS,
  YEARS,
  PAPER_TYPES,
  DISTRICTS,
  SCHOOL_LEVELS,
} from '@/utils/constant'
import { getPapers, addFavorite, removeFavorite, getFavorites } from '@/services/api'
import { storage, STUDENT_KEY, USER_KEY } from '@/utils/storage'
import type { Paper } from '@/services/mock'

const subjects = SUBJECTS
const years = YEARS
const paperTypes = PAPER_TYPES
const districts = DISTRICTS.slice(0, 8)
const schoolLevels = SCHOOL_LEVELS
const allGrades = [1, 2, 3, 4, 5, 6, 7, 8, 9]

const papers = ref<Paper[]>([])
const showFilterPanel = ref(false)
const favSet = ref(new Set<string>())

const filters = ref<{
  grade?: number
  subject?: string
  year?: number
  paper_type?: string
  district?: string
  level?: string
}>({})

const activeFilters = computed(() => {
  const list: { key: string; label: string }[] = []
  const f = filters.value
  if (f.grade) list.push({ key: 'grade', label: `${f.grade}年级` })
  if (f.subject) {
    const sub = subjects.find(s => s.value === f.subject)
    if (sub) list.push({ key: 'subject', label: sub.label })
  }
  if (f.year) list.push({ key: 'year', label: `${f.year}年` })
  if (f.paper_type) {
    const t = paperTypes.find(pt => pt.value === f.paper_type)
    if (t) list.push({ key: 'paper_type', label: t.label })
  }
  if (f.district) list.push({ key: 'district', label: f.district })
  if (f.level) {
    const l = schoolLevels.find(sl => sl.value === f.level)
    if (l) list.push({ key: 'level', label: l.label })
  }
  return list
})

onShow(() => {
  const student = storage.get<{ grade?: number }>(STUDENT_KEY)
  if (student?.grade) {
    filters.value.grade = student.grade
  }
  const navSubject = uni.getStorageSync('nav_subject')
  if (navSubject && !filters.value.subject) {
    filters.value.subject = navSubject
  }
  loadPapers()
  loadFavorites()
})

async function loadPapers() {
  uni.showLoading({ title: '加载中...' })
  const res = await getPapers(filters.value)
  papers.value = res
  uni.hideLoading()
}

function applyFilters() {
  showFilterPanel.value = false
  loadPapers()
}

function removeFilter(key: string) {
  (filters.value as any)[key] = undefined
  if (key === 'subject') uni.removeStorageSync('nav_subject')
  loadPapers()
}

function clearFilters() {
  filters.value = {}
  uni.removeStorageSync('nav_subject')
}

async function toggleFav(paperId: string) {
  const user = storage.get<{ user_id?: string }>(USER_KEY)
  if (!user?.user_id) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }
  if (favSet.value.has(paperId)) {
    favSet.value.delete(paperId)
    await removeFavorite(user.user_id, paperId).catch(() => {})
    uni.showToast({ title: '已取消收藏', icon: 'none' })
  } else {
    favSet.value.add(paperId)
    await addFavorite(user.user_id, paperId).catch(() => {})
    uni.showToast({ title: '已收藏', icon: 'none' })
  }
}

function isFav(paperId: string) {
  return favSet.value.has(paperId)
}

async function loadFavorites() {
  const user = storage.get<{ user_id?: string }>(USER_KEY)
  if (!user?.user_id) return
  try {
    const list = await getFavorites(user.user_id)
    favSet.value = new Set(list.map((p: any) => p.paper_id))
  } catch (e) {
    // ignore
  }
}

function toggleSubject(val: string) {
  filters.value.subject = filters.value.subject === val ? undefined : val
  uni.removeStorageSync('nav_subject')
}

function goToDetail(paperId: string) {
  uni.navigateTo({ url: `/pages/paper/detail?paperId=${paperId}` })
}
</script>

<style scoped>
.paper-list-page {
  min-height: 100vh;
  background: var(--color-bg-page);
  padding-bottom: 110px;
}

.filter-bar {
  background: var(--color-bg-card);
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border);
}

.filter-scroll {
  white-space: nowrap;
}

.filter-chips {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px;
}

.filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  background: var(--color-primary-bg);
  color: var(--color-primary);
  border-radius: var(--radius-full);
  font-size: 13px;
}

.chip-close {
  font-size: 14px;
  margin-left: 2px;
}

.filter-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 14px;
  background: var(--color-bg-page);
  color: var(--color-text-secondary);
  border-radius: var(--radius-full);
  font-size: 13px;
}

.paper-list {
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.paper-card {
  background: var(--color-bg-card);
  border-radius: var(--radius-lg);
  padding: 16px;
  box-shadow: var(--shadow-card);
}

.paper-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 10px;
}

.paper-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text-primary);
  flex: 1;
  padding-right: 12px;
}

.paper-level {
  padding: 2px 8px;
  border-radius: var(--radius-md);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.paper-level.first {
  background: var(--color-primary-bg);
  color: var(--color-primary);
}

.paper-level.second {
  background: var(--color-accent-bg);
  color: var(--color-accent);
}

.paper-level.district {
  background: var(--color-tertiary-bg);
  color: var(--color-tertiary);
}

.paper-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.meta-tag {
  font-size: 12px;
  color: var(--color-text-tertiary);
  background: var(--color-bg-page);
  padding: 2px 8px;
  border-radius: var(--radius-md);
}

.paper-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.difficulty-badge {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: var(--radius-md);
}

.difficulty-badge.简单 {
  background: var(--color-tertiary-bg);
  color: var(--color-tertiary);
}

.difficulty-badge.中等 {
  background: var(--color-accent-bg);
  color: var(--color-accent);
}

.difficulty-badge.较难 {
  background: var(--color-primary-bg);
  color: var(--color-primary-dark);
}

.paper-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.action-text {
  font-size: 12px;
  color: var(--color-text-tertiary);
}

.fav-btn {
  font-size: 18px;
  color: var(--color-primary);
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80px 40px;
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.empty-text {
  font-size: 16px;
  color: var(--color-text-secondary);
  margin-bottom: 6px;
}

.empty-tip {
  font-size: 13px;
  color: var(--color-text-tertiary);
}

.filter-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(45, 27, 18, 0.42);
  z-index: 2000;
}

.filter-panel {
  position: absolute;
  right: 0;
  top: 0;
  bottom: 0;
  width: 84%;
  max-width: 360px;
  background: var(--color-bg-card);
  display: flex;
  flex-direction: column;
  box-shadow: -10px 0 30px rgba(45, 27, 18, 0.12);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 18px 20px;
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
}

.panel-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
}

.panel-clear {
  font-size: 14px;
  color: var(--color-primary);
  padding: 6px 0 6px 12px;
}

.panel-body {
  flex: 1;
  min-height: 0;
  height: 0;
  padding: 18px 20px 24px;
  box-sizing: border-box;
}

.filter-group {
  margin-bottom: 22px;
}

.group-label {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text-primary);
  margin-bottom: 12px;
  display: block;
}

.option-group {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.option-item {
  min-width: 78px;
  padding: 10px 12px;
  background: var(--color-bg-page);
  border-radius: var(--radius-lg);
  border: 1px solid transparent;
  font-size: 14px;
  color: var(--color-text-secondary);
  text-align: center;
  line-height: 1.2;
}

.option-item.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #fff;
  font-weight: 600;
}

.panel-footer {
  flex-shrink: 0;
  padding: 12px 20px calc(18px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--color-border);
  background: var(--color-bg-card);
  box-shadow: 0 -6px 18px rgba(45, 27, 18, 0.06);
  position: relative;
  z-index: 1;
}

.btn-confirm {
  width: 100%;
  height: 50px;
  background: linear-gradient(135deg, var(--color-primary), var(--color-primary-dark));
  color: #fff;
  border-radius: var(--radius-lg);
  font-size: 16px;
  font-weight: 600;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 18px rgba(255, 107, 74, 0.22);
}
</style>
