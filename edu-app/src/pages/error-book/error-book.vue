<template>
  <view class="error-book-page">
    <view class="error-header">
      <view class="header-info">
        <text class="error-count">{{ filteredErrors.length }}</text>
        <text class="error-label">道错题</text>
      </view>
      <view class="filter-tabs">
        <view
          v-for="sub in subjects"
          :key="sub.value"
          class="filter-tab"
          :class="{ active: currentFilter === sub.value }"
          @click="currentFilter = sub.value"
        >
          {{ sub.label }}
        </view>
        <view
          class="filter-tab"
          :class="{ active: currentFilter === 'all' }"
          @click="currentFilter = 'all'"
        >
          全部
        </view>
      </view>
    </view>

    <view class="error-list">
      <view
        v-for="err in filteredErrors"
        :key="err.err_id"
        class="error-card"
        :class="{ mastered: err.is_mastered }"
      >
        <view class="error-top">
          <view class="error-tags">
            <text class="err-tag" :class="err.wrong_tag">{{ err.wrong_tag_label }}</text>
            <text class="err-subject">{{ subjectLabel(err.question.subject) }}</text>
          </view>
          <text class="err-time">{{ formatTime(err.create_time) }}</text>
        </view>
        <text class="err-content">{{ err.question.content }}</text>
        <view class="err-kp">
          <text class="kp-label">知识点</text>
          <text class="kp-value">{{ err.question.knowledge_point }}</text>
        </view>
        <view class="error-actions">
          <button class="action-btn redo" @click="redoError(err)">重做错题</button>
          <button class="action-btn analysis" @click="viewAnalysis(err)">查看解析</button>
          <button
            class="action-btn master"
            v-if="!err.is_mastered"
            @click="markMastered(err.err_id)"
          >
            已掌握
          </button>
        </view>
      </view>
    </view>

    <view class="empty-state" v-if="filteredErrors.length === 0">
      <text class="empty-icon">🎉</text>
      <text class="empty-text">暂无错题，继续保持！</text>
    </view>

    <view class="export-bar">
      <button class="btn-export" @click="exportPDF">
        <text class="export-icon">📄</text>
        导出本周错题PDF
      </button>
    </view>

    <!-- 重做错题弹窗 -->
    <view class="redo-overlay" v-if="showRedoModal" @click.stop>
      <view class="redo-modal" @click.stop>
        <view class="redo-header">
          <text class="redo-title">重做错题</text>
          <text class="redo-close" @click="closeRedoModal">✕</text>
        </view>

        <view class="redo-body" v-if="currentRedoQuestion">
          <view class="redo-type">
            <text class="redo-type-tag">{{ currentRedoQuestion.q_type_label }}</text>
            <text class="redo-kp">{{ currentRedoQuestion.knowledge_point }}</text>
          </view>
          <text class="redo-content">{{ currentRedoQuestion.content }}</text>

          <!-- 选择题 -->
          <view class="redo-options" v-if="currentRedoQuestion.options">
            <view
              v-for="(opt, idx) in currentRedoQuestion.options"
              :key="idx"
              class="redo-option"
              :class="redoOptionClass(String.fromCharCode(65 + idx))"
              @click.stop="selectRedoAnswer(String.fromCharCode(65 + idx))"
            >
              <text class="redo-radio">{{ String.fromCharCode(65 + idx) }}</text>
              <text class="redo-opt-text">{{ opt }}</text>
            </view>
          </view>

          <!-- 判断题 -->
          <view class="redo-options" v-else-if="currentRedoQuestion.q_type === 'judge'">
            <view
              class="redo-option"
              :class="redoOptionClass('正确')"
              @click.stop="selectRedoAnswer('正确')"
            >
              <text class="redo-radio">✓</text>
              <text class="redo-opt-text">正确</text>
            </view>
            <view
              class="redo-option"
              :class="redoOptionClass('错误')"
              @click.stop="selectRedoAnswer('错误')"
            >
              <text class="redo-radio">✗</text>
              <text class="redo-opt-text">错误</text>
            </view>
          </view>

          <!-- 结果 -->
          <view class="redo-result" v-if="showResult && redoGradingResult">
            <text class="result-text" :class="isRedoCorrect ? 'result-correct' : 'result-wrong'">
              {{ isRedoCorrect ? '答对了' : '答错了' }}
            </text>
            <view class="result-lines">
              <text class="result-answer">你的答案：{{ redoAnswerText }}</text>
              <text class="result-answer">
                {{ redoGradingResult.is_ai_graded ? 'AI答案' : '参考答案' }}：{{ correctAnswerText }}
              </text>
              <text class="result-comment">{{ redoGradingResult.ai_comment }}</text>
            </view>
          </view>
        </view>

        <view class="redo-footer">
          <button class="redo-btn submit" v-if="!showResult" :disabled="redoSubmitting" @click.stop="submitRedo">
            {{ redoSubmitting ? 'AI批改中...' : '提交答案' }}
          </button>
          <button class="redo-btn again" v-if="showResult && !isRedoCorrect" @click.stop="resetRedo">再试一次</button>
          <button class="redo-btn master" v-if="showResult && isRedoCorrect" @click.stop="masterRedo">标记已掌握</button>
        </view>
      </view>
    </view>

    <!-- AI解析弹窗 -->
    <view class="analysis-overlay" v-if="showAnalysisModal" @click.stop>
      <view class="analysis-modal" @click.stop>
        <view class="analysis-header">
          <view>
            <text class="analysis-title">AI题目解析</text>
            <text class="analysis-subtitle">先看答案，再看解题路径</text>
          </view>
          <text class="analysis-close" @click="closeAnalysisModal">✕</text>
        </view>

        <view class="analysis-body" v-if="currentAnalysisQuestion && currentAnalysis">
          <view class="analysis-question-card">
            <view class="redo-type">
              <text class="redo-type-tag">{{ currentAnalysisQuestion.q_type_label }}</text>
              <text class="redo-kp">{{ currentAnalysisQuestion.knowledge_point }}</text>
            </view>
            <text class="analysis-question">{{ currentAnalysisQuestion.content }}</text>
            <view class="analysis-options" v-if="currentAnalysisQuestion.options">
              <text
                v-for="opt in currentAnalysisQuestion.options"
                :key="opt"
                class="analysis-option"
                :class="{ answer: opt.startsWith(currentAnalysis.standard_answer + '.') }"
              >
                {{ opt }}
              </text>
            </view>
          </view>

          <view class="analysis-section answer-section">
            <text class="analysis-section-title">标准答案</text>
            <text class="analysis-answer">{{ analysisAnswerText }}</text>
          </view>

          <view class="analysis-section">
            <text class="analysis-section-title">考察知识点</text>
            <text class="analysis-text">{{ currentAnalysis.knowledge_text }}</text>
          </view>

          <view class="analysis-section">
            <text class="analysis-section-title">解题过程</text>
            <view class="analysis-steps">
              <view
                v-for="(step, idx) in currentAnalysis.thinking_step"
                :key="idx"
                class="analysis-step"
              >
                <text class="step-dot">{{ idx + 1 }}</text>
                <text class="step-content">{{ step }}</text>
              </view>
            </view>
          </view>

          <view class="analysis-section tip-section">
            <text class="analysis-section-title">易错点提醒</text>
            <text class="analysis-text">{{ currentAnalysis.error_tips }}</text>
          </view>
        </view>

        <view class="analysis-footer">
          <button class="analysis-btn secondary" @click.stop="redoFromAnalysis">重做这题</button>
          <button class="analysis-btn primary" @click.stop="closeAnalysisModal">知道了</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { SUBJECTS } from '@/utils/constant'
import { getAIAnalysis, getErrorRecords, gradeQuestion, markMastered as markMasteredApi } from '@/services/api'
import { storage, STUDENT_KEY } from '@/utils/storage'
import type { AIAnalysis, ErrorRecord } from '@/services/mock'

const subjects = SUBJECTS
const currentFilter = ref('all')
const errorRecords = ref<ErrorRecord[]>([])

// 重做弹窗状态
const showRedoModal = ref(false)
const currentRedoQuestion = ref<any>(null)
const currentRedoErrId = ref('')
const redoAnswer = ref('')
const showResult = ref(false)
const isRedoCorrect = ref(false)
const redoSubmitting = ref(false)
const redoGradingResult = ref<any>(null)
const showAnalysisModal = ref(false)
const currentAnalysis = ref<AIAnalysis | null>(null)
const currentAnalysisQuestion = ref<any>(null)
const currentAnalysisErr = ref<ErrorRecord | null>(null)

const filteredErrors = computed(() => {
  if (currentFilter.value === 'all') return errorRecords.value.filter(e => !e.is_mastered)
  return errorRecords.value.filter(e => e.question.subject === currentFilter.value && !e.is_mastered)
})

const correctAnswerText = computed(() => {
  const ans = redoGradingResult.value?.ai_answer || currentRedoQuestion.value?.standard_answer || ''
  return formatAnswerText(ans)
})

const redoAnswerText = computed(() => {
  return formatAnswerText(redoAnswer.value)
})

const analysisAnswerText = computed(() => {
  if (!currentAnalysis.value) return ''
  if ((currentAnalysis.value as any).standard_answer_text) return (currentAnalysis.value as any).standard_answer_text
  return formatQuestionAnswerText(currentAnalysisQuestion.value, currentAnalysis.value.standard_answer)
})

onShow(() => {
  loadErrors()
})

async function loadErrors() {
  const student = storage.get<{ student_id?: string }>(STUDENT_KEY)
  const sid = student?.student_id
  if (!sid) return
  uni.showLoading({ title: '加载中...' })
  errorRecords.value = await getErrorRecords(sid)
  uni.hideLoading()
}

function subjectLabel(val: string) {
  const sub = subjects.find(s => s.value === val)
  return sub?.label || val
}

function formatTime(time: string) {
  const d = new Date(time)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

function redoError(err: ErrorRecord) {
  currentRedoQuestion.value = err.question
  currentRedoErrId.value = err.err_id
  redoAnswer.value = ''
  showResult.value = false
  isRedoCorrect.value = false
  redoSubmitting.value = false
  redoGradingResult.value = null
  showRedoModal.value = true
}

function closeRedoModal() {
  showRedoModal.value = false
}

function selectRedoAnswer(answer: string) {
  if (showResult.value) return
  redoAnswer.value = answer
}

function formatAnswerText(answer: string) {
  return formatQuestionAnswerText(currentRedoQuestion.value, answer)
}

function formatQuestionAnswerText(question: any, answer: string) {
  if (!question) return answer || ''
  if (question.q_type === 'judge') return answer || ''
  if (!question.options || !/^[A-D]$/.test(answer || '')) return answer || ''
  const idx = answer.charCodeAt(0) - 65
  return question.options[idx] || answer
}

function redoOptionClass(answer: string) {
  const expected = redoGradingResult.value?.ai_answer || currentRedoQuestion.value?.standard_answer
  return {
    selected: redoAnswer.value === answer,
    correct: showResult.value && expected === answer,
    wrong: showResult.value && redoAnswer.value === answer && expected !== answer,
  }
}

async function submitRedo() {
  if (!redoAnswer.value) {
    uni.showToast({ title: '请先选择答案', icon: 'none' })
    return
  }
  if (!currentRedoQuestion.value?.q_id) return

  const student = storage.get<{ student_id?: string }>(STUDENT_KEY)
  const sid = student?.student_id
  if (!sid) {
    uni.showToast({ title: '请先登录并选择年级', icon: 'none' })
    return
  }

  redoSubmitting.value = true
  uni.showLoading({ title: 'AI批改中...' })
  try {
    const result = await gradeQuestion({
      student_id: sid,
      q_id: currentRedoQuestion.value.q_id,
      answer: redoAnswer.value,
    })
    redoGradingResult.value = result.item
    isRedoCorrect.value = !!result.item?.is_correct
    showResult.value = true
  } catch (e) {
    uni.showToast({ title: 'AI批改失败，请稍后重试', icon: 'none' })
  } finally {
    redoSubmitting.value = false
    uni.hideLoading()
  }
}

function resetRedo() {
  redoAnswer.value = ''
  showResult.value = false
  isRedoCorrect.value = false
  redoGradingResult.value = null
}

async function masterRedo() {
  await markMastered(currentRedoErrId.value)
  closeRedoModal()
}

async function viewAnalysis(err: ErrorRecord) {
  currentAnalysisErr.value = err
  currentAnalysisQuestion.value = err.question
  currentAnalysis.value = null
  showAnalysisModal.value = true
  uni.showLoading({ title: '解析中...' })
  try {
    currentAnalysis.value = await getAIAnalysis(err.q_id)
  } catch (e) {
    showAnalysisModal.value = false
    uni.showToast({ title: '解析加载失败，请稍后重试', icon: 'none' })
  } finally {
    uni.hideLoading()
  }
}

function closeAnalysisModal() {
  showAnalysisModal.value = false
  currentAnalysis.value = null
  currentAnalysisQuestion.value = null
  currentAnalysisErr.value = null
}

function redoFromAnalysis() {
  if (!currentAnalysisErr.value) return
  const err = currentAnalysisErr.value
  closeAnalysisModal()
  redoError(err)
}

async function markMastered(errId: string) {
  uni.showLoading({ title: '标记中...' })
  await markMasteredApi(errId)
  errorRecords.value = errorRecords.value.filter(e => e.err_id !== errId)
  uni.hideLoading()
  uni.showToast({ title: '已标记掌握', icon: 'success' })
}

function exportPDF() {
  uni.showToast({ title: '正在生成PDF...', icon: 'none' })
}
</script>

<style scoped>
.error-book-page {
  min-height: 100vh;
  background: var(--color-bg-page);
  padding-bottom: 110px;
}

.error-header {
  background: linear-gradient(135deg, var(--color-primary), #e85535);
  padding: clamp(18px, 5vw, 28px) clamp(16px, 4vw, 20px) 22px;
  color: #fff;
  box-shadow: 0 8px 24px rgba(255, 107, 74, 0.22);
  border-radius: 0 0 var(--radius-xl) var(--radius-xl);
}

.header-info {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-bottom: 18px;
}

.error-count {
  font-size: clamp(32px, 8vw, 42px);
  font-weight: 700;
  line-height: 1;
}

.error-label {
  font-size: 15px;
  opacity: 0.9;
}

.filter-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.filter-tab {
  min-width: 56px;
  padding: 8px 14px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 999px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.9);
  text-align: center;
  line-height: 1.1;
}

.filter-tab.active {
  background: #fff;
  color: var(--color-primary);
  font-weight: 600;
}

.error-list {
  padding: 14px clamp(14px, 4vw, 20px);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.error-card {
  background: var(--color-bg-card);
  border-radius: var(--radius-lg);
  padding: 16px;
  box-shadow: var(--shadow-card);
}

.error-card.mastered {
  opacity: 0.6;
}

.error-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.error-tags {
  display: flex;
  gap: 8px;
}

.err-tag {
  font-size: 11px;
  padding: 2px 10px;
  border-radius: 999px;
  font-weight: 600;
}

.err-tag.misread {
  background: #FFF0EC;
  color: var(--color-primary);
}

.err-tag.calculation {
  background: var(--color-accent-bg);
  color: var(--color-accent);
}

.err-tag.forget {
  background: var(--color-tertiary-bg);
  color: var(--color-tertiary);
}

.err-tag.composition {
  background: var(--color-primary-bg);
  color: var(--color-primary);
}

.err-tag.wrong,
.err-tag.unanswered {
  background: #FFF0EC;
  color: var(--color-primary);
}

.err-subject {
  font-size: 11px;
  color: var(--color-text-tertiary);
  background: var(--color-bg-page);
  padding: 2px 10px;
  border-radius: 999px;
}

.err-time {
  font-size: 12px;
  color: var(--color-text-tertiary);
}

.err-content {
  font-size: 14px;
  color: var(--color-text-primary);
  line-height: 1.6;
  margin-bottom: 10px;
  display: block;
}

.err-kp {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
}

.kp-label {
  font-size: 11px;
  color: var(--color-text-secondary);
}

.kp-value {
  font-size: 12px;
  color: var(--color-primary);
}

.error-actions {
  display: flex;
  gap: 8px;
}

.action-btn {
  flex: 1;
  height: 36px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.action-btn.redo {
  background: var(--color-primary-bg);
  color: var(--color-primary);
}

.action-btn.analysis {
  background: var(--color-accent-bg);
  color: var(--color-accent);
}

.action-btn.master {
  background: var(--color-tertiary-bg);
  color: var(--color-tertiary);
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
}

.export-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: #fff;
  padding: 12px 16px;
  border-top: 1px solid rgba(255, 107, 74, 0.1);
}

.btn-export {
  width: 100%;
  height: 48px;
  background: linear-gradient(135deg, var(--color-primary), #e85535);
  color: #fff;
  border-radius: var(--radius-lg);
  font-size: 15px;
  font-weight: 600;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-shadow: 0 6px 18px rgba(255, 107, 74, 0.3);
}

.export-icon {
  font-size: 16px;
}

/* 重做弹窗 */
.redo-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(45, 27, 18, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
}

.redo-modal {
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  width: 100%;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: var(--shadow-blob);
}

.redo-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid rgba(255, 107, 74, 0.1);
}

.redo-title {
  font-size: 17px;
  font-weight: 700;
  color: var(--color-text-primary);
}

.redo-close {
  font-size: 20px;
  color: var(--color-text-tertiary);
  padding: 4px;
}

.redo-body {
  padding: 16px;
  overflow-y: auto;
  flex: 1;
}

.redo-type {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.redo-type-tag {
  font-size: 12px;
  padding: 3px 10px;
  background: var(--color-primary-bg);
  color: var(--color-primary);
  border-radius: 999px;
  font-weight: 600;
}

.redo-kp {
  font-size: 12px;
  color: var(--color-text-secondary);
  padding: 3px 10px;
  background: var(--color-bg-page);
  border-radius: 999px;
}

.redo-content {
  font-size: 15px;
  color: var(--color-text-primary);
  line-height: 1.7;
  margin-bottom: 16px;
  display: block;
}

.redo-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 16px;
}

.redo-option {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  background: var(--color-bg-page);
  border-radius: var(--radius-lg);
  border: 2px solid transparent;
  transition: all 0.2s;
}

.redo-option.selected {
  border-color: var(--color-primary);
  background: var(--color-primary-bg);
}

.redo-option.correct {
  border-color: var(--color-tertiary);
  background: var(--color-tertiary-bg);
}

.redo-option.wrong {
  border-color: #FF4D4F;
  background: #FFF2F0;
}

.redo-radio {
  width: 28px;
  height: 28px;
  background: #fff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  color: var(--color-text-secondary);
  flex-shrink: 0;
}

.redo-option.selected .redo-radio {
  background: var(--color-primary);
  color: #fff;
}

.redo-option.correct .redo-radio {
  background: var(--color-tertiary);
  color: #fff;
}

.redo-option.wrong .redo-radio {
  background: #FF4D4F;
  color: #fff;
}

.redo-opt-text {
  font-size: 14px;
  color: var(--color-text-primary);
}

.redo-result {
  text-align: center;
  padding: 12px;
  background: var(--color-bg-page);
  border-radius: var(--radius-lg);
  margin-bottom: 12px;
}

.result-text {
  font-size: 16px;
  font-weight: 700;
  display: block;
  margin-bottom: 6px;
}

.result-lines {
  display: flex;
  flex-direction: column;
  gap: 6px;
  text-align: left;
}

.result-correct {
  color: var(--color-tertiary);
}

.result-wrong {
  color: #FF4D4F;
}

.result-answer {
  font-size: 14px;
  color: var(--color-text-secondary);
}

.result-comment {
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.5;
}

.redo-footer {
  padding: 12px 16px 16px;
  border-top: 1px solid rgba(255, 107, 74, 0.08);
}

.redo-btn {
  width: 100%;
  height: 44px;
  border-radius: var(--radius-lg);
  font-size: 15px;
  font-weight: 600;
  border: none;
  color: #fff;
}

.redo-btn.submit {
  background: linear-gradient(135deg, var(--color-primary), #e85535);
  box-shadow: 0 4px 14px rgba(255, 107, 74, 0.3);
}

.redo-btn:disabled {
  opacity: 0.65;
}

.redo-btn.again {
  background: var(--color-accent);
  box-shadow: 0 4px 14px rgba(255, 186, 51, 0.3);
}

.redo-btn.master {
  background: var(--color-tertiary);
  box-shadow: 0 4px 14px rgba(78, 205, 196, 0.3);
}

/* AI解析弹窗 */
.analysis-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(45, 27, 18, 0.45);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 2100;
}

.analysis-modal {
  width: 100%;
  max-height: 88vh;
  background: var(--color-bg-card);
  border-radius: var(--radius-xl) var(--radius-xl) 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: var(--shadow-blob);
}

.analysis-header {
  padding: 18px 18px 14px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  border-bottom: 1px solid rgba(255, 107, 74, 0.08);
  flex-shrink: 0;
}

.analysis-title {
  display: block;
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-bottom: 4px;
}

.analysis-subtitle {
  display: block;
  font-size: 12px;
  color: var(--color-text-secondary);
}

.analysis-close {
  font-size: 22px;
  color: var(--color-text-tertiary);
  padding: 2px 4px 8px 12px;
}

.analysis-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 16px 18px;
  background: var(--color-bg-page);
}

.analysis-question-card,
.analysis-section {
  background: var(--color-bg-card);
  border-radius: var(--radius-lg);
  padding: 14px;
  margin-bottom: 12px;
  box-shadow: var(--shadow-card);
}

.analysis-question {
  display: block;
  font-size: 15px;
  color: var(--color-text-primary);
  line-height: 1.7;
}

.analysis-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}

.analysis-option {
  display: block;
  padding: 10px 12px;
  border-radius: var(--radius-lg);
  background: var(--color-bg-page);
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 1.4;
}

.analysis-option.answer {
  background: var(--color-tertiary-bg);
  color: var(--color-tertiary);
  font-weight: 600;
}

.analysis-section-title {
  display: block;
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-bottom: 8px;
}

.analysis-text {
  display: block;
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.7;
}

.answer-section {
  background: var(--color-primary-bg);
  border: 1px solid rgba(255, 107, 74, 0.15);
}

.analysis-answer {
  display: block;
  font-size: 16px;
  font-weight: 700;
  color: var(--color-primary);
  line-height: 1.6;
}

.analysis-steps {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.analysis-step {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.step-dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 1px;
}

.step-content {
  flex: 1;
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.6;
}

.tip-section {
  border: 1px solid rgba(255, 107, 74, 0.15);
  background: #FFF7F7;
}

.analysis-footer {
  flex-shrink: 0;
  display: flex;
  gap: 10px;
  padding: 12px 16px calc(16px + env(safe-area-inset-bottom, 0px));
  background: var(--color-bg-card);
  border-top: 1px solid rgba(255, 107, 74, 0.08);
}

.analysis-btn {
  flex: 1;
  height: 44px;
  border: none;
  border-radius: var(--radius-lg);
  font-size: 15px;
  font-weight: 600;
}

.analysis-btn.secondary {
  color: var(--color-primary);
  background: var(--color-primary-bg);
}

.analysis-btn.primary {
  color: #fff;
  background: linear-gradient(135deg, var(--color-primary), #e85535);
  box-shadow: 0 4px 14px rgba(255, 107, 74, 0.3);
}
</style>
