<template>
  <view class="answer-page" v-if="questions.length > 0">
    <!-- 顶部进度条 -->
    <view class="progress-bar">
      <view class="progress-info">
        <text class="progress-text">已答 {{ answeredCount }}/{{ questions.length }} 题</text>
        <text class="progress-time">{{ formatTime(elapsedTime) }}</text>
      </view>
      <view class="progress-track">
        <view class="progress-fill" :style="{ width: (answeredCount / questions.length * 100) + '%' }"></view>
      </view>
      <view class="ai-recognize-row">
        <button class="ai-recognize-btn" @click="scanAnswerSheet">AI识别试卷答案</button>
        <text class="ai-recognize-tip" v-if="recognitionSummary">
          {{ recognitionSummary }}
        </text>
      </view>
    </view>

    <!-- 题目区域 -->
    <swiper class="question-swiper" :current="currentIndex" @change="onSwiperChange">
      <swiper-item v-for="(q, idx) in questions" :key="q.q_id">
        <scroll-view scroll-y class="question-scroll">
          <view class="question-card">
            <view class="question-header">
              <text class="question-number">第{{ idx + 1 }}题</text>
              <text class="question-type">{{ q.q_type_label }}</text>
              <text class="question-score">{{ q.score }}分</text>
            </view>
            <text class="question-content">{{ q.content }}</text>

            <!-- 选择题 -->
            <view class="options-list" v-if="q.options">
              <view
                v-for="(opt, oIdx) in q.options"
                :key="oIdx"
                class="option-item"
                :class="{ selected: answers[q.q_id] === String.fromCharCode(65 + oIdx) }"
                @click="selectAnswer(q.q_id, String.fromCharCode(65 + oIdx))"
              >
                <text class="option-radio">{{ answers[q.q_id] === String.fromCharCode(65 + oIdx) ? '●' : '○' }}</text>
                <text class="option-text">{{ opt }}</text>
              </view>
            </view>

            <!-- 判断题 -->
            <view class="judge-options" v-else-if="q.q_type === 'judge'">
              <view
                class="judge-btn"
                :class="{ selected: answers[q.q_id] === '正确' }"
                @click="selectAnswer(q.q_id, '正确')"
              >
                正确
              </view>
              <view
                class="judge-btn"
                :class="{ selected: answers[q.q_id] === '错误' }"
                @click="selectAnswer(q.q_id, '错误')"
              >
                错误
              </view>
            </view>

            <!-- 填空/简答 -->
            <view class="text-answer" v-else>
              <textarea
                class="answer-input"
                v-model="answers[q.q_id]"
                placeholder="请输入答案..."
                :maxlength="500"
              />
            </view>

            <text class="knowledge-tag">知识点：{{ q.knowledge_point }}</text>
          </view>
        </scroll-view>
      </swiper-item>
    </swiper>

    <!-- 底部导航 -->
    <view class="answer-footer">
      <button class="nav-btn" :disabled="currentIndex === 0" @click="prevQuestion">上一题</button>
      <view class="dot-nav">
        <view
          v-for="(q, idx) in questions"
          :key="idx"
          class="dot"
          :class="{ active: idx === currentIndex, answered: answers[q.q_id] }"
          @click="currentIndex = idx"
        ></view>
      </view>
      <button class="nav-btn" v-if="currentIndex < questions.length - 1" @click="nextQuestion">
        下一题
      </button>
      <button class="nav-btn submit-btn" v-else @click="submitPaper">交卷</button>
    </view>

    <!-- 交卷确认 -->
    <view class="modal-mask" v-if="showSubmitConfirm">
      <view class="modal-content">
        <text class="modal-title">确认交卷？</text>
        <text class="modal-text">
          已答 {{ answeredCount }}/{{ questions.length }} 题，{{ questions.length - answeredCount }} 题未作答
        </text>
        <view class="modal-actions">
          <button class="btn-cancel" @click="showSubmitConfirm = false">继续作答</button>
          <button class="btn-confirm" @click="confirmSubmit">确认交卷</button>
        </view>
      </view>
    </view>

    <!-- 批改结果 -->
    <view class="modal-mask" v-if="showGradingResult && gradingResult">
      <view class="grading-modal">
        <text class="modal-title">AI批改完成</text>
        <view class="grading-summary">
          <text class="summary-score">得分：{{ gradingResult.summary.score }}/{{ gradingResult.summary.total_score }}</text>
          <text class="summary-meta">
            正确率 {{ gradingResult.summary.correct_rate }}% · 答对 {{ gradingResult.summary.correct_count }}/{{ gradingResult.summary.total_questions }} 题
          </text>
        </view>
        <scroll-view scroll-y class="grading-list">
          <view
            v-for="item in gradingResult.items"
            :key="item.q_id"
            class="grading-item"
            :class="{ correct: item.is_correct, wrong: !item.is_correct }"
          >
            <view class="grading-item-top">
              <text class="grading-question-no">第{{ item.question_no }}题</text>
              <text class="grading-status">{{ item.is_correct ? '正确' : '错误' }}</text>
            </view>
            <text class="grading-basis">
              {{ item.is_ai_graded ? 'AI先解题后比对' : '参考答案辅助判定' }}
            </text>
            <text class="grading-answer">你的答案：{{ item.user_answer || '未作答' }}</text>
            <text class="grading-answer" v-if="item.is_ai_graded">
              AI答案：{{ item.ai_answer || '未生成' }}
              <text v-if="item.ai_answer_text && item.ai_answer_text !== item.ai_answer">（{{ item.ai_answer_text }}）</text>
            </text>
            <text class="grading-answer" v-else>参考答案：{{ item.standard_answer || '无参考答案' }}</text>
            <text class="grading-comment" v-if="!item.is_correct">{{ item.ai_comment }}</text>
          </view>
        </scroll-view>
        <button class="btn-result" @click="closeGradingResult">确定</button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad, onUnload } from '@dcloudio/uni-app'
import { getQuestions, recognizeAnswerSheet, gradePaper, getStudentInfo, getParentDashboard } from '@/services/api'
import { storage, STUDENT_KEY, USER_KEY } from '@/utils/storage'
import type { Question } from '@/services/mock'

const questions = ref<Question[]>([])
const currentIndex = ref(0)
const answers = ref<Record<string, string>>({})
const elapsedTime = ref(0)
const showSubmitConfirm = ref(false)
const showGradingResult = ref(false)
const recognitionSummary = ref('')
const gradingStudentId = ref('')
const gradingResult = ref<any>(null)
let timer: any = null

const answeredCount = computed(() => {
  return Object.values(answers.value).filter(v => v && v.trim()).length
})

onLoad((options) => {
  if (options?.paperId && options?.subject) loadQuestions(options.paperId, options.subject)

  timer = setInterval(() => {
    elapsedTime.value++
  }, 1000)
})

onUnload(() => {
  if (timer) clearInterval(timer)
  autoSaveProgress()
})

function autoSaveProgress() {
  const paperId = questions.value[0]?.paper_id
  if (!paperId) return
  const key = `answer_progress_${paperId}`
  uni.setStorageSync(key, JSON.stringify({
    answers: answers.value,
    elapsedTime: elapsedTime.value,
    currentIndex: currentIndex.value,
    savedAt: Date.now(),
  }))
}

function restoreProgress(paperId: string) {
  const key = `answer_progress_${paperId}`
  const raw = uni.getStorageSync(key)
  if (!raw) return false
  try {
    const data = JSON.parse(raw)
    if (data.answers) answers.value = data.answers
    if (data.elapsedTime) elapsedTime.value = data.elapsedTime
    if (data.currentIndex !== undefined) currentIndex.value = data.currentIndex
    return true
  } catch (e) {
    return false
  }
}

function clearProgress(paperId: string) {
  uni.removeStorageSync(`answer_progress_${paperId}`)
}

async function loadQuestions(paperId: string, subject: string) {
  uni.showLoading({ title: '加载中...' })
  questions.value = await getQuestions(paperId, subject)
  uni.hideLoading()

  // 恢复未完成的答题进度
  const restored = restoreProgress(paperId)
  if (restored) {
    uni.showModal({
      title: '恢复进度',
      content: '检测到上次未完成的答题记录，是否继续？',
      success: (res) => {
        if (!res.confirm) {
          answers.value = {}
          elapsedTime.value = 0
          currentIndex.value = 0
          clearProgress(paperId)
        }
      },
    })
  }
}

function onSwiperChange(e: any) {
  currentIndex.value = e.detail.current
}

function selectAnswer(qId: string, answer: string) {
  answers.value[qId] = answer
}

function prevQuestion() {
  if (currentIndex.value > 0) currentIndex.value--
}

function nextQuestion() {
  if (currentIndex.value < questions.value.length - 1) currentIndex.value++
}

async function submitPaper() {
  const sid = await resolveGradingStudentId()
  if (!sid) return
  gradingStudentId.value = sid
  showSubmitConfirm.value = true
}

async function resolveGradingStudentId() {
  const student = storage.get<{ student_id?: string }>(STUDENT_KEY)
  if (student?.student_id) return student.student_id

  const user = storage.get<{ user_id?: string; role?: string }>(USER_KEY)
  if (!user?.user_id) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return ''
  }

  if (user.role === 'student') {
    try {
      const savedStudent = await getStudentInfo(user.user_id)
      if (savedStudent?.student_id) {
        storage.set(STUDENT_KEY, savedStudent)
        return savedStudent.student_id
      }
    } catch (e) {
      // 没有学生档案时进入年级选择页
    }

    uni.showModal({
      title: '需要选择年级',
      content: '当前学生账号还没有年级档案，选择年级后才能保存AI批改结果。',
      confirmText: '去选择',
      success: (res) => {
        if (res.confirm) uni.navigateTo({ url: '/pages/login/grade-select' })
      },
    })
    return ''
  }

  if (user.role === 'parent') {
    try {
      const dashboard = await getParentDashboard(user.user_id)
      const studentId = dashboard?.students?.[0]?.student_id
      if (studentId) return studentId
    } catch (e) {
      // 绑定状态读取失败时仍提示去绑定
    }

    uni.showModal({
      title: '需要绑定学生',
      content: '你当前登录的是家长账号。交卷需要先绑定孩子的学生账号，才能保存批改结果和错题。',
      confirmText: '去绑定',
      success: (res) => {
        if (res.confirm) uni.navigateTo({ url: '/pages/parent/bind' })
      },
    })
    return ''
  }

  uni.showToast({ title: '账号状态异常，请重新登录', icon: 'none' })
  return ''
}

function scanAnswerSheet() {
  const paperId = questions.value[0]?.paper_id
  if (!paperId) {
    uni.showToast({ title: '暂无试卷题目', icon: 'none' })
    return
  }

  uni.chooseImage({
    count: 1,
    sourceType: ['camera', 'album'],
    success: async () => {
      uni.showLoading({ title: 'AI识别中...' })
      try {
        const result = await recognizeAnswerSheet({
          paper_id: paperId,
          imageBase64: 'mock_base64',
        })
        answers.value = { ...answers.value, ...(result.answers || {}) }
        const recognizedCount = Object.keys(result.answers || {}).length
        const needReview = result.summary?.need_review || 0
        recognitionSummary.value = recognizedCount > 0
          ? `已填入${recognizedCount}题，${needReview}题需确认`
          : `未自动填答案，${needReview || questions.value.length}题需人工确认`
        autoSaveProgress()
        uni.hideLoading()
        uni.showToast({
          title: recognizedCount > 0 ? '识别完成，请核对后交卷' : '未识别到可用答案',
          icon: 'none',
        })
      } catch (e) {
        uni.hideLoading()
        uni.showToast({ title: '识别失败，请重试', icon: 'none' })
      }
    },
  })
}

async function confirmSubmit() {
  showSubmitConfirm.value = false
  uni.showLoading({ title: '提交中...' })

  const sid = gradingStudentId.value || await resolveGradingStudentId()
  if (!sid) {
    uni.hideLoading()
    return
  }

  try {
    const result = await gradePaper({
      student_id: sid,
      paper_id: questions.value[0].paper_id,
      answers: answers.value,
      cost_time: elapsedTime.value,
    })
    clearProgress(questions.value[0].paper_id)
    uni.hideLoading()
    gradingResult.value = result
    showGradingResult.value = true
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: '批改失败，请重试', icon: 'none' })
  }
}

function closeGradingResult() {
  showGradingResult.value = false
  uni.navigateBack()
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}
</script>

<style scoped>
.answer-page {
  min-height: 100vh;
  background: var(--color-bg-page);
  display: flex;
  flex-direction: column;
}

.progress-bar {
  background: var(--color-bg-card);
  padding: 12px 16px;
  border-bottom: 1px solid var(--color-border);
}

.progress-info {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
}

.progress-text {
  font-size: 13px;
  color: var(--color-text-secondary);
}

.progress-time {
  font-size: 13px;
  color: var(--color-primary);
  font-weight: 600;
}

.progress-track {
  height: 6px;
  background: var(--color-primary-bg);
  border-radius: var(--radius-full);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--color-primary), var(--color-primary-dark));
  border-radius: var(--radius-full);
  transition: width 0.3s;
}

.ai-recognize-row {
  margin-top: 10px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.ai-recognize-btn {
  height: 34px;
  padding: 0 12px;
  background: var(--color-primary-bg);
  color: var(--color-primary);
  border-radius: var(--radius-full);
  font-size: 13px;
  font-weight: 600;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ai-recognize-tip {
  flex: 1;
  font-size: 12px;
  color: var(--color-text-secondary);
}

.question-swiper {
  flex: 1;
}

.question-scroll {
  height: 100%;
  padding: 16px;
}

.question-card {
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  padding: 20px;
  margin-bottom: 20px;
  box-shadow: var(--shadow-card);
}

.question-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.question-number {
  font-size: 15px;
  font-weight: 700;
  color: var(--color-primary);
}

.question-type {
  font-size: 12px;
  color: var(--color-text-tertiary);
  background: var(--color-bg-page);
  padding: 2px 8px;
  border-radius: var(--radius-md);
}

.question-score {
  font-size: 12px;
  color: var(--color-primary);
}

.question-content {
  font-size: 15px;
  color: var(--color-text-primary);
  line-height: 1.7;
  margin-bottom: 20px;
  display: block;
}

.options-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 16px;
}

.option-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px;
  background: var(--color-bg-page);
  border-radius: var(--radius-full);
  border: 2px solid transparent;
}

.option-item.selected {
  border-color: var(--color-primary);
  background: var(--color-primary-bg);
}

.option-radio {
  font-size: 16px;
  color: var(--color-primary);
}

.option-text {
  font-size: 14px;
  color: var(--color-text-primary);
}

.judge-options {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.judge-btn {
  flex: 1;
  padding: 14px;
  text-align: center;
  background: var(--color-bg-page);
  border-radius: var(--radius-full);
  font-size: 15px;
  color: var(--color-text-secondary);
  border: 2px solid transparent;
}

.judge-btn.selected {
  border-color: var(--color-primary);
  background: var(--color-primary-bg);
  color: var(--color-primary);
  font-weight: 600;
}

.text-answer {
  margin-bottom: 16px;
}

.answer-input {
  width: 100%;
  min-height: 120px;
  background: var(--color-bg-page);
  border-radius: var(--radius-lg);
  padding: 12px;
  font-size: 14px;
  border: none;
}

.knowledge-tag {
  font-size: 12px;
  color: var(--color-text-tertiary);
  background: var(--color-accent-bg);
  padding: 6px 12px;
  border-radius: var(--radius-full);
  display: inline-block;
}

.answer-footer {
  background: var(--color-bg-card);
  padding: 12px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-top: 1px solid var(--color-border);
}

.nav-btn {
  padding: 10px 20px;
  background: var(--color-bg-page);
  color: var(--color-text-secondary);
  border-radius: var(--radius-full);
  font-size: 14px;
  font-weight: 600;
  border: none;
}

.nav-btn.submit-btn {
  background: linear-gradient(135deg, var(--color-primary), var(--color-primary-dark));
  color: #fff;
}

.dot-nav {
  display: flex;
  gap: 6px;
  flex: 1;
  justify-content: center;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-text-tertiary);
}

.dot.active {
  background: var(--color-primary);
  width: 20px;
  border-radius: 4px;
}

.dot.answered {
  background: var(--color-tertiary);
}

.modal-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(45, 27, 18, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 40px;
}

.modal-content {
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  padding: 28px;
  width: 100%;
  max-width: 300px;
}

.modal-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  display: block;
  text-align: center;
  margin-bottom: 12px;
}

.modal-text {
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.6;
  display: block;
  text-align: center;
  margin-bottom: 20px;
}

.modal-actions {
  display: flex;
  gap: 12px;
}

.btn-cancel {
  flex: 1;
  height: 44px;
  background: var(--color-bg-page);
  color: var(--color-text-secondary);
  border-radius: var(--radius-full);
  font-size: 14px;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-confirm {
  flex: 1;
  height: 44px;
  background: linear-gradient(135deg, var(--color-primary), var(--color-primary-dark));
  color: #fff;
  border-radius: var(--radius-full);
  font-size: 14px;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.grading-modal {
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  padding: 20px;
  width: 100%;
  max-width: 360px;
  max-height: 82vh;
  display: flex;
  flex-direction: column;
}

.grading-summary {
  background: var(--color-primary-bg);
  border-radius: var(--radius-lg);
  padding: 12px;
  margin-bottom: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.summary-score {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-primary);
  text-align: center;
}

.summary-meta {
  font-size: 13px;
  color: var(--color-text-secondary);
  text-align: center;
}

.grading-list {
  max-height: 46vh;
  margin-bottom: 14px;
}

.grading-item {
  border-radius: var(--radius-lg);
  padding: 12px;
  margin-bottom: 10px;
  border: 1px solid var(--color-border);
}

.grading-item.correct {
  background: var(--color-tertiary-bg);
  border-color: var(--color-tertiary);
}

.grading-item.wrong {
  background: var(--color-primary-bg);
  border-color: var(--color-primary-light);
}

.grading-item-top {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
}

.grading-question-no {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-text-primary);
}

.grading-status {
  font-size: 13px;
  font-weight: 700;
  color: var(--color-primary);
}

.grading-item.wrong .grading-status {
  color: var(--color-primary-dark);
}

.grading-basis {
  width: fit-content;
  font-size: 12px;
  color: var(--color-primary);
  background: var(--color-primary-bg);
  border-radius: var(--radius-md);
  padding: 3px 8px;
  margin-bottom: 6px;
  display: block;
}

.grading-answer,
.grading-comment {
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.6;
  display: block;
}

.grading-comment {
  color: var(--color-primary-dark);
  margin-top: 4px;
}

.btn-result {
  width: 100%;
  height: 44px;
  background: linear-gradient(135deg, var(--color-primary), var(--color-primary-dark));
  color: #fff;
  border-radius: var(--radius-full);
  font-size: 15px;
  font-weight: 600;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 18px rgba(255, 107, 74, 0.22);
}
</style>
