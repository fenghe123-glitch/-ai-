<template>
  <view class="ai-search-page">
    <view class="search-header">
      <text class="search-title">AI拍照搜题</text>
      <text class="search-subtitle">拍下题目，自动识别题干、正确答案和解题过程</text>
    </view>

    <view class="subject-tabs">
      <view
        v-for="item in subjectOptions"
        :key="item.value"
        class="subject-tab"
        :class="{ active: selectedSubject === item.value }"
        @click="selectedSubject = item.value"
      >
        {{ item.label }}
      </view>
    </view>

    <view class="camera-area" :class="{ recognizing: isRecognizing }" @click="takePhoto">
      <image v-if="selectedImage" class="preview-image" :src="selectedImage" mode="aspectFill" />
      <view v-else class="camera-placeholder">
        <text class="camera-icon">📷</text>
        <text class="camera-text">点击拍摄或从相册选择</text>
        <text class="camera-tip">支持印刷体试卷、手写题目识别</text>
      </view>
      <view v-if="selectedImage" class="retake-mask">
        <text>{{ isRecognizing ? 'AI识别中...' : '重新选择照片' }}</text>
      </view>
    </view>

    <view class="error-card" v-if="errorMessage">
      <text class="error-title">识别未完成</text>
      <text class="error-text">{{ errorMessage }}</text>
    </view>

    <view class="result-section" v-if="searchResult">
      <view class="result-summary">
        <view>
          <text class="summary-title">识别结果</text>
          <text class="summary-desc">
            已识别本题，置信度 {{ formatConfidence(searchResult.confidence) }}
          </text>
        </view>
        <text class="quality-tag" :class="{ warn: searchResult.image_quality !== 'clear' }">
          {{ imageQualityText }}
        </text>
      </view>

      <view class="recognized-text" v-if="searchResult.recognized_text">
        <text class="recognized-label">识别到的题目</text>
        <text class="recognized-content">{{ searchResult.recognized_text }}</text>
      </view>

      <view class="question-result-list">
        <view v-for="item in searchResult.questions" :key="item.q_id" class="question-result-card">
          <view class="question-result-head">
            <view class="question-tags">
              <text class="question-index">第{{ item.question_no }}题</text>
              <text class="question-type">{{ item.q_type_label }}</text>
              <text class="question-subject">{{ item.subject_label }}</text>
            </view>
            <text class="confidence">{{ formatConfidence(item.confidence) }}</text>
          </view>

          <text class="question-content">{{ item.content }}</text>

          <view class="option-list" v-if="item.options && item.options.length">
            <view v-for="(option, idx) in item.options" :key="idx" class="option-item">
              {{ option }}
            </view>
          </view>

          <view class="answer-box">
            <text class="answer-label">正确答案</text>
            <text class="answer-text">{{ item.standard_answer_text || item.standard_answer }}</text>
          </view>

          <view class="analysis-box">
            <view class="analysis-title-row">
              <text class="analysis-title">解题过程</text>
              <text class="knowledge">{{ item.knowledge_point }}</text>
            </view>
            <view class="step-list">
              <view v-for="(step, idx) in item.analysis.thinking_step" :key="idx" class="step-item">
                <text class="step-num">{{ idx + 1 }}</text>
                <text class="step-text">{{ step }}</text>
              </view>
            </view>
          </view>

          <view class="tips-box" v-if="item.analysis.error_tips">
            <text class="tips-label">易错提醒</text>
            <text class="tips-text">{{ item.analysis.error_tips }}</text>
          </view>

          <button class="detail-btn" @click.stop="goToAnalysis(item.q_id)">查看完整解析</button>
        </view>
      </view>
    </view>

    <view class="recent-searches" v-if="recentSearches.length > 0">
      <text class="section-title">最近搜题</text>
      <view class="search-list">
        <view
          v-for="(item, idx) in recentSearches"
          :key="idx"
          class="search-item"
          @click="goToAnalysis(item.q_id)"
        >
          <text class="search-text">{{ item.text }}</text>
          <text class="search-time">{{ item.time }}</text>
        </view>
      </view>
    </view>

    <view class="tips-section">
      <text class="section-title">拍摄小技巧</text>
      <view class="tip-list">
        <view class="tip-item">
          <text class="tip-num">1</text>
          <text class="tip-text">保持光线充足，避免阴影遮挡</text>
        </view>
        <view class="tip-item">
          <text class="tip-num">2</text>
          <text class="tip-text">尽量正对题目，减少倾斜角度</text>
        </view>
        <view class="tip-item">
          <text class="tip-num">3</text>
          <text class="tip-text">一张照片尽量只拍同一页题目，边缘留出少量空白</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { searchByImage } from '@/services/api'

interface SearchHistory {
  q_id: string
  text: string
  time: string
}

interface SearchQuestion {
  q_id: string
  question_no: number
  subject_label: string
  q_type_label: string
  content: string
  options?: string[]
  knowledge_point: string
  standard_answer: string
  standard_answer_text?: string
  confidence: number
  analysis: {
    knowledge_text: string
    thinking_step: string[]
    error_tips: string
  }
}

interface SearchResult {
  search_id: string
  q_id: string
  text: string
  recognized_text: string
  recognition_mode: string
  confidence: number
  image_quality: string
  questions: SearchQuestion[]
  summary?: {
    total: number
    choice: number
    fill: number
    need_review: number
  }
}

const SEARCH_HISTORY_KEY = 'search_history'
const recentSearches = ref<SearchHistory[]>([])
const selectedImage = ref('')
const selectedSubject = ref('all')
const isRecognizing = ref(false)
const searchResult = ref<SearchResult | null>(null)
const errorMessage = ref('')
const subjectOptions = [
  { label: '自动', value: 'all' },
  { label: '语文', value: 'chinese' },
  { label: '数学', value: 'math' },
  { label: '英语', value: 'english' },
]

const imageQualityText = computed(() => {
  if (!searchResult.value) return ''
  return searchResult.value.image_quality === 'clear' ? '清晰' : '需复核'
})

function loadHistory() {
  const raw = uni.getStorageSync(SEARCH_HISTORY_KEY)
  if (raw) {
    try {
      recentSearches.value = JSON.parse(raw).slice(0, 20)
    } catch (e) {
      recentSearches.value = []
    }
  }
}

function saveHistory(qId: string, text: string) {
  const item = { q_id: qId, text, time: new Date().toLocaleString() }
  const list = [item, ...recentSearches.value.filter(h => h.q_id !== qId)].slice(0, 20)
  recentSearches.value = list
  uni.setStorageSync(SEARCH_HISTORY_KEY, JSON.stringify(list))
}

function blobToBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error || new Error('read image failed'))
    reader.readAsDataURL(blob)
  })
}

async function readImageBase64(res: any) {
  const file = Array.isArray(res.tempFiles) ? res.tempFiles[0] : null
  if (file instanceof Blob) return blobToBase64(file)
  if (file?.file instanceof Blob) return blobToBase64(file.file)

  const path = Array.isArray(res.tempFilePaths) ? res.tempFilePaths[0] : ''
  if (path) {
    const response = await fetch(path)
    const blob = await response.blob()
    return blobToBase64(blob)
  }

  throw new Error('empty image')
}

function takePhoto() {
  if (isRecognizing.value) return
  uni.chooseImage({
    count: 1,
    sourceType: ['camera', 'album'],
    success: async (res: any) => {
      const path = Array.isArray(res.tempFilePaths) ? res.tempFilePaths[0] : ''
      selectedImage.value = path || selectedImage.value
      isRecognizing.value = true
      uni.showLoading({ title: 'AI识别中...' })

      try {
        errorMessage.value = ''
        searchResult.value = null
        const imageBase64 = await readImageBase64(res)
        const result = await searchByImage({
          imageBase64,
          subject: selectedSubject.value === 'all' ? undefined : selectedSubject.value,
          maxQuestions: 1,
        }) as SearchResult

        searchResult.value = result
        if (result.q_id) saveHistory(result.q_id, result.text || '图片搜题')
        uni.showToast({ title: '已识别本题', icon: 'success' })
      } catch (e) {
        const message = e instanceof Error ? e.message : '识别失败，请重新拍摄'
        errorMessage.value = message
        uni.showToast({ title: message.slice(0, 20), icon: 'none' })
      } finally {
        isRecognizing.value = false
        uni.hideLoading()
      }
    },
  })
}

function formatConfidence(value: number) {
  const n = Math.round(Number(value) || 0)
  return `${n}%`
}

function goToAnalysis(qId: string) {
  uni.navigateTo({ url: `/pages/ai/analysis?qId=${qId}` })
}

loadHistory()
</script>

<style scoped>
.ai-search-page {
  min-height: 100vh;
  background: var(--color-bg-page);
  padding: 20px 16px 28px;
}

.search-header {
  text-align: center;
  margin-bottom: 18px;
}

.search-title {
  font-size: 22px;
  font-weight: 700;
  color: var(--color-text-primary);
  display: block;
  margin-bottom: 6px;
}

.search-subtitle {
  font-size: 13px;
  color: var(--color-text-secondary);
}

.subject-tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin-bottom: 14px;
}

.subject-tab {
  height: 36px;
  border-radius: 18px;
  background: var(--color-bg-card);
  color: var(--color-text-secondary);
  font-size: 14px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow-card);
}

.subject-tab.active {
  background: var(--color-primary);
  color: #fff;
}

.camera-area {
  position: relative;
  min-height: 220px;
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  margin-bottom: 18px;
  overflow: hidden;
  box-shadow: var(--shadow-blob);
  border: 2px solid transparent;
  background-image: linear-gradient(var(--color-bg-card), var(--color-bg-card)),
                    linear-gradient(135deg, var(--color-primary-light), var(--color-accent));
  background-origin: border-box;
  background-clip: padding-box, border-box;
}

.camera-area.recognizing {
  opacity: 0.86;
}

.camera-placeholder {
  min-height: 220px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px 20px;
}

.camera-icon {
  font-size: 56px;
  margin-bottom: 12px;
}

.camera-text {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-bottom: 4px;
}

.camera-tip {
  font-size: 12px;
  color: var(--color-text-tertiary);
}

.preview-image {
  width: 100%;
  height: 260px;
  display: block;
}

.retake-mask {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 44px;
  background: rgba(45, 27, 18, 0.54);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}

.result-section,
.recent-searches,
.tips-section {
  background: var(--color-bg-card);
  border-radius: var(--radius-lg);
  padding: 18px;
  margin-bottom: 16px;
  box-shadow: var(--shadow-card);
}

.error-card {
  background: var(--color-primary-bg);
  border: 1px solid #ffd6d6;
  border-radius: var(--radius-lg);
  padding: 14px;
  margin-bottom: 16px;
}

.error-title {
  display: block;
  color: #d93025;
  font-size: 15px;
  font-weight: 800;
  margin-bottom: 6px;
}

.error-text {
  display: block;
  color: #8a3a3a;
  font-size: 13px;
  line-height: 1.6;
}

.result-summary {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.summary-title {
  display: block;
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-bottom: 4px;
}

.summary-desc {
  display: block;
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.5;
}

.quality-tag {
  height: 28px;
  padding: 0 10px;
  border-radius: 14px;
  background: var(--color-tertiary-bg);
  color: var(--color-tertiary);
  font-size: 13px;
  font-weight: 700;
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.quality-tag.warn {
  background: var(--color-accent-bg);
  color: #d88600;
}

.recognized-text {
  background: var(--color-primary-bg);
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 14px;
}

.recognized-label {
  display: block;
  color: var(--color-text-secondary);
  font-size: 12px;
  margin-bottom: 6px;
}

.recognized-content {
  display: block;
  color: var(--color-text-primary);
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-line;
  max-height: 112px;
  overflow: hidden;
}

.question-result-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.question-result-card {
  border: 1px solid var(--color-primary-bg);
  border-radius: var(--radius-lg);
  padding: 14px;
  background: var(--color-bg-card);
}

.question-result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.question-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.question-index,
.question-type,
.question-subject {
  height: 24px;
  padding: 0 8px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
}

.question-index {
  background: var(--color-primary-bg);
  color: var(--color-primary);
}

.question-type,
.question-subject {
  background: var(--color-primary-bg);
  color: var(--color-text-secondary);
}

.confidence {
  color: var(--color-tertiary);
  font-size: 13px;
  font-weight: 700;
  flex-shrink: 0;
}

.question-content {
  display: block;
  color: var(--color-text-primary);
  font-size: 16px;
  line-height: 1.7;
  margin-bottom: 12px;
  white-space: pre-line;
}

.option-list {
  display: grid;
  gap: 8px;
  margin-bottom: 12px;
}

.option-item {
  min-height: 38px;
  border-radius: 12px;
  background: var(--color-primary-bg);
  color: var(--color-text-primary);
  font-size: 14px;
  line-height: 1.5;
  padding: 9px 12px;
}

.answer-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: var(--color-primary-bg);
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 12px;
}

.answer-label {
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 700;
}

.answer-text {
  color: var(--color-primary);
  font-size: 16px;
  font-weight: 800;
  text-align: right;
  word-break: break-all;
}

.analysis-box {
  margin-bottom: 12px;
}

.analysis-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.analysis-title {
  color: var(--color-text-primary);
  font-size: 15px;
  font-weight: 800;
}

.knowledge {
  color: var(--color-primary);
  background: var(--color-primary-bg);
  border-radius: 12px;
  padding: 4px 8px;
  font-size: 12px;
}

.step-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.step-item {
  display: flex;
  gap: 8px;
  align-items: flex-start;
}

.step-num {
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

.step-text {
  flex: 1;
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 1.65;
}

.tips-box {
  background: var(--color-accent-bg);
  border-radius: 12px;
  padding: 10px 12px;
  margin-bottom: 12px;
}

.tips-label {
  display: block;
  color: #c47a00;
  font-size: 12px;
  font-weight: 800;
  margin-bottom: 4px;
}

.tips-text {
  display: block;
  color: #6b5a35;
  font-size: 13px;
  line-height: 1.6;
}

.detail-btn {
  width: 100%;
  height: 40px;
  border: none;
  border-radius: 12px;
  background: var(--color-primary);
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  box-shadow: 0 4px 0 rgba(255, 107, 74, 0.3);
}

.section-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-bottom: 14px;
  display: block;
}

.search-list {
  display: flex;
  flex-direction: column;
}

.search-item {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid var(--color-primary-bg);
}

.search-item:last-child {
  border-bottom: none;
}

.search-text {
  flex: 1;
  font-size: 14px;
  color: var(--color-text-primary);
  line-height: 1.5;
}

.search-time {
  font-size: 12px;
  color: var(--color-text-tertiary);
  flex-shrink: 0;
}

.tip-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tip-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.tip-num {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--color-primary-bg);
  color: var(--color-primary);
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tip-text {
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.6;
}

@media (max-width: 360px) {
  .ai-search-page {
    padding-left: 12px;
    padding-right: 12px;
  }

  .search-title {
    font-size: 20px;
  }

  .question-content {
    font-size: 15px;
  }
}
</style>
