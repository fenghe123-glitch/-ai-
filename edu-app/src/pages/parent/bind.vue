<template>
  <view class="bind-page">
    <view class="bind-header">
      <text class="bind-title">亲子绑定</text>
      <text class="bind-subtitle">绑定后家长可查看孩子学习数据</text>
    </view>

    <view class="bind-tabs">
      <view
        class="bind-tab"
        :class="{ active: bindMode === 'code' }"
        @click="bindMode = 'code'"
      >
        绑定码绑定
      </view>
      <view
        class="bind-tab"
        :class="{ active: bindMode === 'qr' }"
        @click="bindMode = 'qr'"
      >
        扫码绑定
      </view>
    </view>

    <!-- 绑定码方式 -->
    <view class="bind-content" v-if="bindMode === 'code'">
      <view class="code-input-group">
        <text class="input-label">请输入学生端生成的6位绑定码</text>
        <view class="code-boxes">
          <input
            v-for="i in 6"
            :key="i"
            class="code-box"
            type="number"
            maxlength="1"
            v-model="codeDigits[i-1]"
          />
        </view>
      </view>
      <button class="btn-bind" @click="bindByCode">确认绑定</button>
    </view>

    <!-- 扫码方式 -->
    <view class="bind-content" v-if="bindMode === 'qr'">
      <view class="qr-area">
        <view class="qr-placeholder">
          <text class="qr-icon">📷</text>
          <text class="qr-text">点击扫描学生端二维码</text>
        </view>
      </view>
      <button class="btn-bind" @click="scanQR">开始扫码</button>
    </view>

    <view class="bind-tip">
      <text class="tip-title">绑定说明</text>
      <text class="tip-item">1. 学生端进入「我的」-「亲子绑定」生成绑定码</text>
      <text class="tip-item">2. 家长输入绑定码或扫描二维码完成绑定</text>
      <text class="tip-item">3. 绑定成功后家长可查看学习数据并设置管控</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { bindStudent } from '@/services/api'
import { storage, USER_KEY } from '@/utils/storage'

const bindMode = ref('code')
const codeDigits = ref(['', '', '', '', '', ''])

async function bindByCode() {
  const code = codeDigits.value.join('')
  if (code.length !== 6) {
    uni.showToast({ title: '请输入完整绑定码', icon: 'none' })
    return
  }
  const user = storage.get<{ user_id?: string }>(USER_KEY)
  const pid = user?.user_id || ''

  uni.showLoading({ title: '绑定中...' })
  try {
    await bindStudent({ parent_id: pid, student_id: code })
    uni.hideLoading()
    uni.showToast({ title: '绑定成功', icon: 'success' })
    setTimeout(() => {
      uni.navigateBack()
    }, 1500)
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: '绑定失败，请检查绑定码', icon: 'none' })
  }
}

function scanQR() {
  uni.scanCode({
    success: async (res) => {
      const user = storage.get<{ user_id?: string }>(USER_KEY)
      const pid = user?.user_id || ''
      uni.showLoading({ title: '绑定中...' })
      await bindStudent({ parent_id: pid, student_id: res.result })
      uni.hideLoading()
      uni.showToast({ title: '绑定成功', icon: 'success' })
    },
    fail: () => {
      uni.showToast({ title: '扫码失败', icon: 'none' })
    },
  })
}
</script>

<style scoped>
.bind-page {
  min-height: 100vh;
  background: var(--color-bg-page);
  padding: 24px 16px;
}

.bind-header {
  text-align: center;
  margin-bottom: 28px;
}

.bind-title {
  font-size: 22px;
  font-weight: 700;
  color: var(--color-text-primary);
  display: block;
  margin-bottom: 6px;
}

.bind-subtitle {
  font-size: 13px;
  color: var(--color-text-secondary);
}

.bind-tabs {
  display: flex;
  gap: 12px;
  margin-bottom: 24px;
}

.bind-tab {
  flex: 1;
  padding: 12px;
  text-align: center;
  background: var(--color-bg-card);
  border-radius: var(--radius-lg);
  font-size: 15px;
  color: var(--color-text-secondary);
  border: 2px solid transparent;
  transition: all 0.2s;
}

.bind-tab.active {
  border-color: var(--color-primary);
  color: var(--color-primary);
  font-weight: 600;
  background: var(--color-primary-bg);
}

.bind-content {
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  padding: 24px;
  margin-bottom: 20px;
  box-shadow: var(--shadow-card);
}

.code-input-group {
  margin-bottom: 24px;
}

.input-label {
  font-size: 14px;
  color: var(--color-text-secondary);
  margin-bottom: 16px;
  display: block;
  text-align: center;
}

.code-boxes {
  display: flex;
  justify-content: center;
  gap: 10px;
}

.code-box {
  width: 46px;
  height: 54px;
  background: var(--color-bg-page);
  border-radius: 50%;
  text-align: center;
  font-size: 20px;
  font-weight: 700;
  color: var(--color-text-primary);
  border: 2px solid transparent;
  transition: all 0.2s;
}

.code-box:focus {
  border-color: var(--color-primary);
  background: var(--color-primary-bg);
  box-shadow: 0 0 0 4px rgba(255, 107, 74, 0.15);
}

.btn-bind {
  width: 100%;
  height: 50px;
  background: linear-gradient(135deg, var(--color-primary), #e85535);
  color: #fff;
  border-radius: var(--radius-lg);
  font-size: 15px;
  font-weight: 600;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 0 #c94528, 0 8px 20px rgba(255, 107, 74, 0.35);
  position: relative;
  top: 0;
}

.btn-bind:active {
  top: 3px;
  box-shadow: 0 3px 0 #c94528, 0 4px 12px rgba(255, 107, 74, 0.25);
}

.qr-area {
  margin-bottom: 24px;
}

.qr-placeholder {
  background: var(--color-bg-page);
  border-radius: var(--radius-xl);
  padding: 48px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  border: 2px dashed var(--color-accent);
}

.qr-icon {
  font-size: 48px;
  margin-bottom: 12px;
}

.qr-text {
  font-size: 15px;
  color: var(--color-text-secondary);
}

.bind-tip {
  background: var(--color-bg-card);
  border-radius: var(--radius-xl);
  padding: 20px;
  box-shadow: var(--shadow-card);
}

.tip-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-bottom: 12px;
  display: block;
}

.tip-item {
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.8;
  display: block;
}
</style>
