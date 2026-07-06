<template>
  <view class="grade-page">
    <view class="grade-header">
      <text class="grade-title">选择年级</text>
      <text class="grade-subtitle">选择后锁定，家长可在个人中心修改</text>
    </view>

    <view class="stage-section">
      <text class="section-label">选择学段</text>
      <view class="stage-options">
        <view
          class="stage-btn"
          :class="{ active: stage === 'primary' }"
          @click="selectStage('primary')"
        >
          <text class="stage-name">小学</text>
          <text class="stage-desc">1-5年级</text>
        </view>
        <view
          class="stage-btn"
          :class="{ active: stage === 'middle' }"
          @click="selectStage('middle')"
        >
          <text class="stage-name">初中</text>
          <text class="stage-desc">6-9年级</text>
        </view>
      </view>
    </view>

    <view class="grade-section" v-if="stage">
      <text class="section-label">选择年级</text>
      <view class="grade-grid">
        <view
          v-for="g in grades"
          :key="g"
          class="grade-item"
          :class="{ active: grade === g }"
          @click="grade = g"
        >
          <text class="grade-num">{{ g }}</text>
          <text class="grade-unit">年级</text>
        </view>
      </view>
    </view>

    <view class="info-section">
      <text class="section-label">已开通科目（默认全部）</text>
      <view class="subject-list">
        <view class="subject-tag chinese">
          <text class="tag-icon">文</text>
          <text class="tag-name">语文</text>
          <text class="tag-version">部编版（五四学制）</text>
        </view>
        <view class="subject-tag math">
          <text class="tag-icon">数</text>
          <text class="tag-name">数学</text>
          <text class="tag-version">沪教版上海专用</text>
        </view>
        <view class="subject-tag english">
          <text class="tag-icon">英</text>
          <text class="tag-name">英语</text>
          <text class="tag-version">牛津上海版试用本</text>
        </view>
      </view>
    </view>

    <button class="btn-confirm" :disabled="!grade" @click="confirmGrade">
      确认进入
    </button>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { saveStudentInfo } from '@/services/api'
import { storage, STUDENT_KEY, USER_KEY } from '@/utils/storage'

const stage = ref('')
const grade = ref(0)

const grades = computed(() => {
  if (stage.value === 'primary') return [1, 2, 3, 4, 5]
  if (stage.value === 'middle') return [6, 7, 8, 9]
  return []
})

function selectStage(s: string) {
  stage.value = s
  grade.value = 0
}

async function confirmGrade() {
  if (!grade.value) return
  uni.showLoading({ title: '保存中...' })
  try {
    const user = storage.get<{ user_id?: string }>(USER_KEY)
    const res = await saveStudentInfo({
      user_id: user?.user_id || '',
      stage: stage.value,
      grade: grade.value,
      subjects: ['chinese', 'math', 'english'],
    })
    storage.set(STUDENT_KEY, {
      student_id: res.student_id,
      stage: stage.value,
      grade: grade.value,
      subjects: ['chinese', 'math', 'english'],
      bind_code: res.bind_code,
    })
    uni.hideLoading()
    uni.switchTab({ url: '/pages/index/index' })
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: '保存失败', icon: 'none' })
  }
}
</script>

<style scoped>
.grade-page {
  min-height: 100vh;
  background: var(--color-bg-page, #FFF9F5);
  padding: 32px 24px;
}

.grade-header {
  margin-bottom: 28px;
}

.grade-title {
  font-size: 24px;
  font-weight: 700;
  color: var(--color-text-primary, #2D2A26);
  display: block;
  margin-bottom: 6px;
}

.grade-subtitle {
  font-size: 13px;
  color: var(--color-text-tertiary, #A0978E);
}

.stage-section,
.grade-section,
.info-section {
  background: var(--color-bg-card, #FFFFFF);
  border-radius: var(--radius-xl, 24px);
  padding: 22px;
  margin-bottom: 18px;
  box-shadow: var(--shadow-card, 0 4px 20px rgba(255, 107, 74, 0.06), 0 1px 4px rgba(0, 0, 0, 0.03));
}

.section-label {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text-primary, #2D2A26);
  margin-bottom: 16px;
  display: block;
}

.stage-options {
  display: flex;
  gap: 16px;
}

.stage-btn {
  flex: 1;
  background: var(--color-primary-bg, #FFF0EB);
  border-radius: var(--radius-lg, 20px);
  padding: 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  border: 2.5px solid transparent;
  transition: all 0.25s ease;
}

.stage-btn.active {
  border-color: var(--color-primary, #FF6B4A);
  background: var(--color-primary-bg, #FFF0EB);
  box-shadow: var(--shadow-blob, 0 4px 16px rgba(255, 107, 74, 0.18));
}

.stage-name {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary, #2D2A26);
  margin-bottom: 4px;
}

.stage-desc {
  font-size: 12px;
  color: var(--color-text-tertiary, #A0978E);
}

.grade-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.grade-item {
  width: calc(33.33% - 8px);
  background: var(--color-accent-bg, #FFF8EC);
  border-radius: 50%;
  aspect-ratio: 1;
  padding: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 2.5px solid transparent;
  transition: all 0.25s ease;
}

.grade-item.active {
  border-color: var(--color-accent, #FFBA33);
  background: var(--color-accent-bg, #FFF8EC);
  box-shadow: var(--shadow-blob, 0 4px 16px rgba(255, 186, 51, 0.25));
}

.grade-num {
  font-size: 28px;
  font-weight: 700;
  color: var(--color-text-primary, #2D2A26);
}

.grade-unit {
  font-size: 12px;
  color: var(--color-text-secondary, #6B6259);
}

.subject-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.subject-tag {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px;
  border-radius: var(--radius-lg, 20px);
  background: var(--color-bg-page, #FFF9F5);
}

.tag-icon {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 14px;
  font-weight: 700;
}

.chinese .tag-icon { background: var(--color-primary, #FF6B4A); }
.math .tag-icon { background: var(--color-tertiary, #4ECDC4); }
.english .tag-icon { background: var(--color-accent, #FFBA33); }

.tag-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text-primary, #2D2A26);
  width: 50px;
}

.tag-version {
  font-size: 12px;
  color: var(--color-text-tertiary, #A0978E);
  flex: 1;
  text-align: right;
}

.btn-confirm {
  width: 100%;
  height: 54px;
  background: linear-gradient(135deg, var(--color-primary, #FF6B4A), #FF8A6A);
  color: #fff;
  border-radius: var(--radius-xl, 24px);
  font-size: 17px;
  font-weight: 700;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 10px;
  box-shadow: 0 6px 0 0 #D9553A, 0 8px 24px rgba(255, 107, 74, 0.25);
  letter-spacing: 1px;
  transition: all 0.2s ease;
}

.btn-confirm[disabled] {
  opacity: 0.45;
  box-shadow: none;
}
</style>
