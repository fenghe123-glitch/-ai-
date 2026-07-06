<template>
  <view class="analysis-page" v-if="analysis">
    <view class="analysis-header">
      <text class="header-title">AI智能解析</text>
      <text class="header-tag">上海教材知识点</text>
    </view>

    <view class="analysis-card">
      <view class="card-section">
        <view class="section-icon" style="background: #e8f5e9; color: #51cf66;">📚</view>
        <view class="section-content">
          <text class="section-name">考察知识点</text>
          <text class="section-text">{{ analysis.knowledge_text }}</text>
        </view>
      </view>

      <view class="card-section">
        <view class="section-icon" style="background: #f0f6ff; color: #2b7efb;">💡</view>
        <view class="section-content">
          <text class="section-name">分步解题思路</text>
          <view class="step-list">
            <view v-for="(step, idx) in analysis.thinking_step" :key="idx" class="step-item">
              <text class="step-num">{{ idx + 1 }}</text>
              <text class="step-text">{{ step }}</text>
            </view>
          </view>
        </view>
      </view>

      <view class="card-section">
        <view class="section-icon" style="background: #fff8e1; color: #f9a825;">✅</view>
        <view class="section-content">
          <text class="section-name">标准答案</text>
          <text class="section-text">{{ analysis.standard_answer_text || analysis.standard_answer }}</text>
        </view>
      </view>

      <view class="card-section">
        <view class="section-icon" style="background: #ffebee; color: #ff6b6b;">⚠️</view>
        <view class="section-content">
          <text class="section-name">易错点提醒</text>
          <text class="section-text">{{ analysis.error_tips }}</text>
        </view>
      </view>
    </view>

    <view class="similar-section">
      <text class="section-title">举一反三 · 同类上海真题</text>
      <view class="similar-list">
        <view
          v-for="(sim, idx) in similarQuestions"
          :key="idx"
          class="similar-card"
          @click="goToSimilar(sim.q_id)"
        >
          <text class="similar-num">{{ idx + 1 }}</text>
          <view class="similar-info">
            <text class="similar-title">{{ sim.content }}</text>
            <text class="similar-kp">{{ sim.knowledge_point }}</text>
          </view>
        </view>
      </view>
    </view>

    <view class="action-bar">
      <button class="btn-error" @click="addToErrorBook">
        <text class="btn-icon">📝</text>
        加入错题本
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { getAIAnalysis, addErrorRecord } from '@/services/api'
import { storage, STUDENT_KEY } from '@/utils/storage'
import { generateMockQuestions } from '@/services/mock'
import type { AIAnalysis, Question } from '@/services/mock'

const analysis = ref<AIAnalysis | null>(null)
const similarQuestions = ref<Question[]>([])

onLoad((options) => {
  if (options?.qId) loadAnalysis(options.qId)
})

async function loadAnalysis(qId: string) {
  uni.showLoading({ title: '解析中...' })
  analysis.value = await getAIAnalysis(qId)
  similarQuestions.value = generateMockQuestions('similar', 'math', 3)
  uni.hideLoading()
}

async function addToErrorBook() {
  if (!analysis.value) return
  const student = storage.get<{ student_id?: string }>(STUDENT_KEY)
  const sid = student?.student_id
  if (!sid) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }
  uni.showLoading({ title: '添加中...' })
  await addErrorRecord({
    student_id: sid,
    q_id: analysis.value.q_id,
    wrong_tag: 'forget',
  })
  uni.hideLoading()
  uni.showToast({ title: '已加入错题本', icon: 'success' })
}

function goToSimilar(qId: string) {
  uni.navigateTo({ url: `/pages/ai/analysis?qId=${qId}` })
}
</script>

<style scoped>
.analysis-page {
  min-height: 100vh;
  background: var(--color-bg-page);
  padding: 20px 16px;
  padding-bottom: 100px;
}

.analysis-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 20px;
}

.header-title {
  font-size: 20px;
  font-weight: 700;
  color: var(--color-text-primary);
}

.header-tag {
  font-size: 12px;
  color: var(--color-primary);
  background: var(--color-primary-bg);
  padding: 4px 10px;
  border-radius: 12px;
}

.analysis-card {
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  padding: 20px;
  margin-bottom: 16px;
  box-shadow: var(--shadow-card);
}

.card-section {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
}

.card-section:last-child {
  margin-bottom: 0;
}

.section-icon {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  flex-shrink: 0;
}

.section-content {
  flex: 1;
}

.section-name {
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-bottom: 6px;
  display: block;
}

.section-text {
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.7;
  display: block;
}

.step-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.step-item {
  display: flex;
  gap: 8px;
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
}

.step-text {
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.6;
  flex: 1;
}

.similar-section {
  margin-bottom: 20px;
}

.section-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-bottom: 14px;
  display: block;
}

.similar-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.similar-card {
  background: var(--color-bg-card);
  border-radius: var(--radius-lg);
  padding: 14px;
  display: flex;
  gap: 10px;
  align-items: flex-start;
  box-shadow: var(--shadow-card);
}

.similar-num {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--color-primary-bg);
  color: var(--color-primary);
  font-size: 13px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.similar-info {
  flex: 1;
}

.similar-title {
  font-size: 14px;
  color: var(--color-text-primary);
  margin-bottom: 4px;
  display: block;
}

.similar-kp {
  font-size: 12px;
  color: var(--color-text-tertiary);
}

.action-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: var(--color-bg-card);
  padding: 12px 16px;
  border-top: 1px solid var(--color-primary-bg);
}

.btn-error {
  width: 100%;
  height: 48px;
  background: linear-gradient(135deg, var(--color-primary), #e85a3a);
  color: #fff;
  border-radius: var(--radius-lg);
  font-size: 15px;
  font-weight: 600;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-shadow: 0 4px 0 rgba(255, 107, 74, 0.3);
}

.btn-icon {
  font-size: 16px;
}
</style>
