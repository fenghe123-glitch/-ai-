<template>
  <view class="index-page">
    <!-- 顶部信息栏 -->
    <view class="header-bar">
      <view class="grade-info" @click="showGradePicker = true">
        <text class="grade-text">{{ currentGrade }}年级</text>
        <text class="grade-arrow">▼</text>
      </view>
      <view class="subject-tabs">
        <view
          v-for="sub in subjects"
          :key="sub.value"
          class="subject-tab"
          :class="{ active: currentSubject === sub.value }"
          :style="currentSubject === sub.value ? { background: sub.color } : {}"
          @click="switchSubject(sub.value)"
        >
          <text class="tab-text">{{ sub.label }}</text>
        </view>
      </view>
    </view>

    <!-- 快捷功能区 -->
    <view class="quick-actions">
      <view class="action-card search-card" @click="goToAISearch">
        <view class="action-icon">📷</view>
        <view class="action-info">
          <text class="action-title">AI拍照搜题</text>
          <text class="action-desc">一拍即搜，秒出解析</text>
        </view>
      </view>
      <view class="action-card error-card" @click="goToErrorBook">
        <view class="action-icon">📝</view>
        <view class="action-info">
          <text class="action-title">错题本</text>
          <text class="action-desc">{{ errorCount }}道待复习</text>
        </view>
      </view>
    </view>

    <view class="bind-code-bar" v-if="studentBindCode" @click="copyBindCode">
      <text class="bind-label">家长绑定码</text>
      <text class="bind-code">{{ studentBindCode }}</text>
      <text class="bind-copy">复制</text>
    </view>

    <!-- 推荐试卷 -->
    <view class="section">
      <view class="section-header">
        <text class="section-title">推荐试卷</text>
        <text class="section-more" @click="goToPaperList">查看更多 ></text>
      </view>
      <view class="paper-list">
        <view
          v-for="paper in recommendPapers"
          :key="paper.paper_id"
          class="paper-card"
          @click="goToPaperDetail(paper.paper_id)"
        >
          <view class="paper-badge" :class="paper.level">{{ paper.level_label }}</view>
          <text class="paper-title">{{ paper.title }}</text>
          <view class="paper-meta">
            <text class="meta-item">{{ paper.year }}年</text>
            <text class="meta-item">{{ paper.paper_type_label }}</text>
            <text class="meta-item">{{ paper.question_count }}题</text>
          </view>
          <view class="paper-footer">
            <text class="difficulty" :class="paper.difficulty">{{ paper.difficulty }}</text>
            <text class="favorites">{{ paper.done_count || 0 }}人已做</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 三科专区入口 -->
    <view class="section">
      <text class="section-title">科目专区</text>
      <view class="subject-zones">
        <view
          v-for="sub in subjects"
          :key="sub.value"
          class="zone-card"
          :style="{ background: sub.color + '15', borderColor: sub.color + '40' }"
          @click="goToSubject(sub.value)"
        >
          <text class="zone-icon" :style="{ background: sub.color }">{{ sub.icon }}</text>
          <text class="zone-name">{{ sub.label }}专区</text>
          <text class="zone-desc">{{ sub.label }}真题试卷库</text>
        </view>
      </view>
    </view>

    <!-- 最近做题记录 -->
    <view class="section" v-if="recentRecords.length > 0">
      <text class="section-title">最近做题</text>
      <view class="record-list">
        <view
          v-for="rec in recentRecords"
          :key="rec.record_id"
          class="record-item"
        >
          <text class="record-title">{{ rec.paper_title }}</text>
          <view class="record-meta">
            <text class="record-time">{{ formatTime(rec.finish_time) }}</text>
            <text class="record-rate" :class="rec.correct_rate >= 80 ? 'good' : 'bad'">
              正确率 {{ rec.correct_rate }}%
            </text>
          </view>
        </view>
      </view>
    </view>

    <!-- 年级切换弹窗 -->
    <view class="modal-mask" v-if="showGradePicker" @click="showGradePicker = false">
      <view class="modal-content" @click.stop>
        <text class="modal-title">切换年级</text>
        <view class="grade-options">
          <view
            v-for="g in allGrades"
            :key="g"
            class="grade-option"
            :class="{ active: currentGrade === g }"
            @click="switchGrade(g)"
          >
            {{ g }}年级
          </view>
        </view>
      </view>
    </view>

    <!-- AI拍照悬浮按钮 -->
    <view
      class="float-camera"
      :style="{ transform: `translate(${dragX}px, ${dragY}px)` }"
      @touchstart="onDragStart"
      @touchmove.prevent="onDragMove"
      @touchend="onDragEnd"
      @mousedown="onMouseDown"
      @click.stop="onCameraClick"
    >
      <text class="camera-icon">📷</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { SUBJECTS } from '@/utils/constant'
import { getPapers, getStudyRecords, getErrorRecords, updateStudentInfo } from '@/services/api'
import { storage, STUDENT_KEY } from '@/utils/storage'
import type { Paper, StudyRecord } from '@/services/mock'

const subjects = SUBJECTS
const currentSubject = ref('math')
const currentGrade = ref(0)
const showGradePicker = ref(false)
const allGrades = [1, 2, 3, 4, 5, 6, 7, 8, 9]
const recommendPapers = ref<Paper[]>([])
const recentRecords = ref<StudyRecord[]>([])
const errorCount = ref(0)
const studentBindCode = ref('')

// 拖拽状态
const dragX = ref(0)
const dragY = ref(0)
let startX = 0
let startY = 0
let lastX = 0
let lastY = 0
let isDragging = false
let blockNextClick = false

function onDragStart(e: any) {
  const touch = e.touches ? e.touches[0] : e
  startX = touch.clientX
  startY = touch.clientY
  lastX = dragX.value
  lastY = dragY.value
  isDragging = false
}

function onDragMove(e: any) {
  const touch = e.touches ? e.touches[0] : e
  const dx = touch.clientX - startX
  const dy = touch.clientY - startY
  if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
    isDragging = true
  }
  dragX.value = lastX + dx
  dragY.value = lastY + dy
}

function onDragEnd() {
  blockNextClick = isDragging
}

function onCameraClick() {
  if (blockNextClick) {
    blockNextClick = false
    return
  }
  goToAISearch()
}

function onMouseDown(e: MouseEvent) {
  onDragStart(e)
  const move = (ev: MouseEvent) => onDragMove(ev)
  const up = () => {
    document.removeEventListener('mousemove', move)
    document.removeEventListener('mouseup', up)
    onDragEnd()
  }
  document.addEventListener('mousemove', move)
  document.addEventListener('mouseup', up)
}

onShow(() => {
  const student = storage.get<{ grade?: number; currentSubject?: string; student_id?: string }>(STUDENT_KEY)
  if (student?.grade) {
    currentGrade.value = student.grade
  }
  if (student?.currentSubject) {
    currentSubject.value = student.currentSubject
  }
  studentBindCode.value = (student as any)?.bind_code || ''
  loadData()
})

async function loadData() {
  const student = storage.get<{ student_id?: string }>(STUDENT_KEY)
  const sid = student?.student_id || ''

  const papers = await getPapers({
    grade: currentGrade.value,
    subject: currentSubject.value,
  })
  recommendPapers.value = papers.slice(0, 4)

  if (sid) {
    const records = await getStudyRecords(sid)
    recentRecords.value = records.slice(0, 3)

    const errors = await getErrorRecords(sid)
    errorCount.value = errors.length
  }
}

async function switchSubject(sub: string) {
  currentSubject.value = sub
  const student = storage.get<{ grade?: number; stage?: string; subjects?: string[]; student_id?: string }>(STUDENT_KEY)
  if (student) {
    storage.set(STUDENT_KEY, { ...student, currentSubject: sub })
    if (student.student_id) {
      await updateStudentInfo(student.student_id, { subjects: [sub] }).catch(() => {})
    }
  }
  loadData()
}

async function switchGrade(g: number) {
  currentGrade.value = g
  showGradePicker.value = false
  const stage = g <= 5 ? 'primary' : 'middle'
  const student = storage.get<{ grade?: number; stage?: string; subjects?: string[]; student_id?: string }>(STUDENT_KEY)
  if (student) {
    storage.set(STUDENT_KEY, { ...student, grade: g, stage })
    if (student.student_id) {
      await updateStudentInfo(student.student_id, { grade: g, stage }).catch(() => {})
    }
  } else {
    storage.set(STUDENT_KEY, { grade: g, stage, subjects: ['chinese', 'math', 'english'] })
  }
  loadData()
}

function goToAISearch() {
  uni.navigateTo({ url: '/pages/ai/search' })
}

function goToErrorBook() {
  uni.switchTab({ url: '/pages/error-book/error-book' })
}

function copyBindCode() {
  if (!studentBindCode.value) return
  uni.setClipboardData({
    data: studentBindCode.value,
    success: () => uni.showToast({ title: '绑定码已复制', icon: 'success' }),
  })
}

function goToPaperList() {
  uni.switchTab({ url: '/pages/paper/list' })
}

function goToPaperDetail(id: string) {
  uni.navigateTo({ url: `/pages/paper/detail?paperId=${id}` })
}

function goToSubject(sub: string) {
  uni.setStorageSync('nav_subject', sub)
  uni.switchTab({ url: '/pages/paper/list' })
}

function formatTime(time: string) {
  const d = new Date(time)
  return `${d.getMonth() + 1}/${d.getDate()}`
}
</script>

<style scoped>
/* ========= CSS 变量（温暖圆润·玩具质感） ========= */
.index-page {
  --color-primary: #FF7043;
  --color-primary-bg: #FFF0EB;
  --color-accent: #FFB74D;
  --color-accent-bg: #FFF8E1;
  --color-tertiary: #FF8A65;
  --color-tertiary-bg: #FFF3E0;
  --color-bg-page: #FFF9F5;
  --color-bg-card: #FFFFFF;
  --color-text-primary: #2D2D2D;
  --color-text-secondary: #6D6D6D;
  --color-text-tertiary: #A0A0A0;
  --radius-lg: 20px;
  --radius-xl: 24px;
  --shadow-card: 0 4px 16px rgba(255, 112, 67, 0.10);
  --shadow-blob: 0 8px 28px rgba(255, 112, 67, 0.16);
  --shadow-float: 0 6px 24px rgba(255, 112, 67, 0.35);
}

/* ========= 页面容器 ========= */
.index-page {
  min-height: 100vh;
  background: var(--color-bg-page);
  padding-bottom: 110px;
}

/* ========= 顶部栏 ========= */
.header-bar {
  background: #FFFAF6;
  padding: 12px 16px;
  display: flex;
  align-items: center;
  gap: 16px;
  border-bottom: 1px solid #F5EDE6;
}

.grade-info {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 14px;
  background: var(--color-primary-bg);
  border-radius: 20px;
}

.grade-text {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-primary);
}

.grade-arrow {
  font-size: 10px;
  color: var(--color-primary);
}

.subject-tabs {
  flex: 1;
  display: flex;
  gap: 8px;
}

.subject-tab {
  padding: 6px 16px;
  border-radius: 18px;
  background: #F5EDE6;
}

.subject-tab.active {
  background: var(--color-primary);
}

.tab-text {
  font-size: 14px;
  color: var(--color-text-secondary);
}

.subject-tab.active .tab-text {
  color: #fff;
  font-weight: 600;
}

/* ========= 快捷功能区 ========= */
.quick-actions {
  display: flex;
  gap: 12px;
  padding: 16px;
}

.action-card {
  flex: 1;
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  box-shadow: var(--shadow-blob);
}

.search-card {
  background: linear-gradient(135deg, #FF8A65, #FF7043);
}

.search-card .action-title,
.search-card .action-desc {
  color: #fff;
}

.error-card {
  background: linear-gradient(135deg, #FFD54F, #FFB74D);
}

.error-card .action-title,
.error-card .action-desc {
  color: #fff;
}

.action-icon {
  font-size: 28px;
}

.action-info {
  display: flex;
  flex-direction: column;
}

.action-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text-primary);
}

.action-desc {
  font-size: 12px;
  color: var(--color-text-tertiary);
  margin-top: 2px;
}

/* ========= 绑定码条 ========= */
.bind-code-bar {
  margin: 0 16px 16px;
  background: var(--color-bg-card);
  border-radius: var(--radius-lg);
  padding: 12px 14px;
  display: flex;
  align-items: center;
  gap: 10px;
  box-shadow: var(--shadow-card);
}

.bind-label {
  font-size: 13px;
  color: var(--color-text-secondary);
}

.bind-code {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-primary);
  letter-spacing: 0;
}

.bind-copy {
  margin-left: auto;
  font-size: 12px;
  color: var(--color-primary);
  background: var(--color-primary-bg);
  padding: 4px 10px;
  border-radius: 10px;
}

/* ========= 通用 section ========= */
.section {
  padding: 0 16px;
  margin-bottom: 20px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.section-title {
  font-size: 17px;
  font-weight: 700;
  color: var(--color-text-primary);
}

.section-more {
  font-size: 13px;
  color: var(--color-primary);
}

/* ========= 试卷列表 ========= */
.paper-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.paper-card {
  background: var(--color-bg-card);
  border-radius: var(--radius-lg);
  padding: 16px;
  position: relative;
  box-shadow: var(--shadow-card);
}

.paper-badge {
  position: absolute;
  top: 12px;
  right: 12px;
  padding: 2px 8px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 600;
}

.paper-badge.first {
  background: #FFE0DB;
  color: #FF5252;
}

.paper-badge.second {
  background: var(--color-accent-bg);
  color: #F9A825;
}

.paper-badge.district {
  background: #E8F5E9;
  color: #51CF66;
}

.paper-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text-primary);
  margin-bottom: 8px;
  display: block;
  padding-right: 50px;
}

.paper-meta {
  display: flex;
  gap: 0;
  margin-bottom: 8px;
}

.meta-item {
  font-size: 12px;
  color: var(--color-text-tertiary);
  background: transparent;
  padding: 0;
  border-radius: 0;
}

.meta-item::after {
  content: ' · ';
  color: var(--color-text-tertiary);
  margin: 0 2px;
}

.meta-item:last-child::after {
  content: '';
}

.paper-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.difficulty {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 6px;
}

.difficulty.简单 {
  background: #E8F5E9;
  color: #51CF66;
}

.difficulty.中等 {
  background: var(--color-accent-bg);
  color: #F9A825;
}

.difficulty.较难 {
  background: #FFE0DB;
  color: #FF5252;
}

.favorites {
  font-size: 12px;
  color: var(--color-text-tertiary);
}

/* ========= 科目专区 ========= */
.subject-zones {
  display: flex;
  gap: 12px;
}

.zone-card {
  flex: 1;
  border-radius: var(--radius-xl);
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  border: 1px solid transparent;
}

.zone-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  margin-bottom: 8px;
}

.zone-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-primary);
  margin-bottom: 2px;
}

.zone-desc {
  font-size: 11px;
  color: var(--color-text-tertiary);
}

/* ========= 做题记录 ========= */
.record-list {
  background: var(--color-bg-card);
  border-radius: var(--radius-lg);
  padding: 0 16px;
  box-shadow: var(--shadow-card);
}

.record-item {
  padding: 14px 0;
  border-bottom: 1px solid #F5EDE6;
  border-left: 3px solid transparent;
  padding-left: 12px;
}

.record-item:last-child {
  border-bottom: none;
}

.record-title {
  font-size: 14px;
  color: var(--color-text-primary);
  margin-bottom: 6px;
  display: block;
}

.record-meta {
  display: flex;
  justify-content: space-between;
}

.record-time {
  font-size: 12px;
  color: var(--color-text-tertiary);
}

.record-rate {
  font-size: 12px;
  font-weight: 600;
}

.record-rate.good {
  color: #51CF66;
}

.record-rate.bad {
  color: #FF5252;
}

/* ========= 弹窗 ========= */
.modal-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 40px;
}

.modal-content {
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  padding: 24px;
  width: 100%;
  max-width: 300px;
  box-shadow: var(--shadow-blob);
}

.modal-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  display: block;
  text-align: center;
  margin-bottom: 20px;
}

.grade-options {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.grade-option {
  width: calc(33.33% - 7px);
  padding: 12px 0;
  text-align: center;
  background: #F5EDE6;
  border-radius: 14px;
  font-size: 14px;
  color: var(--color-text-secondary);
}

.grade-option.active {
  background: var(--color-primary);
  color: #fff;
  font-weight: 600;
}

/* ========= 悬浮拍照按钮 ========= */
.float-camera {
  position: fixed;
  right: 20px;
  bottom: 110px;
  width: 56px;
  height: 56px;
  background: linear-gradient(135deg, #FF7043, #FF5722);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow-float);
  z-index: 100;
}

.camera-icon {
  font-size: 24px;
}
</style>
