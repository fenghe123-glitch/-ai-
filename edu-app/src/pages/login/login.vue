<template>
  <view class="login-page">
    <view class="login-header">
      <view class="app-logo">
        <text class="logo-icon">学</text>
      </view>
      <text class="app-title">上海智能真题学习</text>
      <text class="app-subtitle">上海本地中小学 · AI真题学习工具</text>
    </view>

    <view class="role-select" v-if="step === 'role'">
      <text class="section-title">请选择您的身份</text>
      <view class="role-options">
        <view
          class="role-card"
          :class="{ active: selectedRole === 'student' }"
          @click="selectedRole = 'student'"
        >
          <text class="role-icon">🎓</text>
          <text class="role-label">我是学生</text>
          <text class="role-desc">做题、搜题、复习错题</text>
        </view>
        <view
          class="role-card"
          :class="{ active: selectedRole === 'parent' }"
          @click="selectedRole = 'parent'"
        >
          <text class="role-icon">👨‍👩‍👧</text>
          <text class="role-label">我是家长</text>
          <text class="role-desc">查看报告、管控时长</text>
        </view>
      </view>
      <button class="btn-primary" :disabled="!selectedRole" @click="goToLogin">
        下一步
      </button>
    </view>

    <view class="login-form" v-if="step === 'login'">
      <text class="section-title">手机号登录</text>
      <view class="input-group">
        <text class="input-label">手机号</text>
        <input
          class="input-field"
          type="text"
          inputmode="numeric"
          v-model="phone"
          placeholder="请输入手机号"
          maxlength="11"
        />
      </view>
      <view class="input-group">
        <text class="input-label">验证码</text>
        <view class="code-row">
          <input
            class="input-field code-input"
            type="text"
            inputmode="numeric"
            v-model="code"
            placeholder="请输入验证码"
            maxlength="6"
          />
          <button
            class="btn-code"
            :disabled="codeCountdown > 0"
            @click="sendCodeHandler"
          >
            {{ codeCountdown > 0 ? `${codeCountdown}s` : '获取验证码' }}
          </button>
        </view>
      </view>

      <view class="privacy-check">
        <checkbox :checked="agreePrivacy" @click="agreePrivacy = !agreePrivacy" />
        <text class="privacy-text">
          我已阅读并同意
          <text class="link">《用户协议》</text>
          和
          <text class="link">《隐私政策》</text>
          ，确认已满14周岁或监护人同意
        </text>
      </view>

      <button class="btn-primary" :disabled="!canLogin" @click="handleLogin">
        登录 / 注册
      </button>

      <view class="divider">
        <text class="divider-line"></text>
        <text class="divider-text">其他登录方式</text>
        <text class="divider-line"></text>
      </view>

      <button class="btn-wechat" @click="handleWxLogin">
        <text class="wx-icon">💬</text>
        微信一键登录
      </button>

      <button class="btn-back" @click="step = 'role'">
        返回重新选择身份
      </button>
    </view>

    <view class="time-limit-modal" v-if="showTimeLimit">
      <view class="modal-content">
        <text class="modal-title">使用提示</text>
        <text class="modal-text">
          根据国家未成年人保护规定，每日22:00至次日8:00限制学生使用学习类APP。请合理安排学习时间。
        </text>
        <button class="btn-primary" @click="showTimeLimit = false">我知道了</button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { login, wxLogin, sendCode } from '@/services/api'
import { storage, TOKEN_KEY, USER_KEY } from '@/utils/storage'

const step = ref<'role' | 'login'>('role')
const selectedRole = ref('')
const phone = ref('')
const code = ref('')
const agreePrivacy = ref(true)
const codeCountdown = ref(0)
const showTimeLimit = ref(false)

const canLogin = computed(() => {
  return phone.value.length === 11 && code.value.length === 4 && agreePrivacy.value
})

function goToLogin() {
  step.value = 'login'
}

async function sendCodeHandler() {
  if (phone.value.length !== 11) {
    uni.showToast({ title: '请输入正确手机号', icon: 'none' })
    return
  }
  try {
    const res = await sendCode(phone.value)
    code.value = res.code
    codeCountdown.value = 60
    uni.showToast({ title: `验证码：${res.code}`, icon: 'success', duration: 3000 })
    const timer = setInterval(() => {
      codeCountdown.value--
      if (codeCountdown.value <= 0) clearInterval(timer)
    }, 1000)
  } catch (e) {
    uni.showToast({ title: '发送失败', icon: 'none' })
  }
}

async function handleLogin() {
  if (!canLogin.value) return
  uni.showLoading({ title: '登录中...' })
  try {
    const res = await login(phone.value, code.value, selectedRole.value)
    storage.set(TOKEN_KEY, res.token)
    storage.set(USER_KEY, res.user)
    uni.hideLoading()

    if (selectedRole.value === 'student') {
      const hour = new Date().getHours()
      if (hour >= 22 || hour < 8) {
        showTimeLimit.value = true
        return
      }
      uni.redirectTo({ url: '/pages/login/grade-select' })
    } else {
      uni.switchTab({ url: '/pages/parent/parent' })
    }
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: '登录失败', icon: 'none' })
  }
}

async function handleWxLogin() {
  if (!agreePrivacy.value) {
    uni.showToast({ title: '请先同意用户协议和隐私政策', icon: 'none' })
    return
  }
  uni.showLoading({ title: '登录中...' })
  try {
    const res = await wxLogin(selectedRole.value || 'student')
    storage.set(TOKEN_KEY, res.token)
    storage.set(USER_KEY, res.user)
    uni.hideLoading()
    if ((selectedRole.value || 'student') === 'parent') {
      uni.switchTab({ url: '/pages/parent/parent' })
    } else {
      uni.redirectTo({ url: '/pages/login/grade-select' })
    }
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: '登录失败', icon: 'none' })
  }
}
</script>

<style scoped>
/* ========== 登录页 - 温暖圆润·玩具质感 ========== */

.login-page {
  min-height: 100vh;
  background: var(--color-bg-page, #FFF9F5);
  background-image: linear-gradient(180deg, rgba(255, 138, 101, 0.18) 0%, rgba(255, 183, 120, 0.10) 30%, var(--color-bg-page, #FFF9F5) 60%);
  padding: 40px 24px;
  font-family: var(--font-family, -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Helvetica Neue', sans-serif);
}

/* ---- 头部 ---- */
.login-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 40px;
}

.app-logo {
  width: 76px;
  height: 76px;
  border-radius: var(--radius-xl, 22px);
  background: linear-gradient(135deg, #FF8A65, #FF6B3D);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
  box-shadow: 0 8px 28px rgba(255, 107, 61, 0.32);
}

.logo-icon {
  color: #fff;
  font-size: 34px;
  font-weight: bold;
}

.app-title {
  font-size: 22px;
  font-weight: 700;
  color: var(--color-text-primary, #2D2A26);
  margin-bottom: 6px;
}

.app-subtitle {
  font-size: 13px;
  color: var(--color-text-tertiary, #A0978E);
}

/* ---- 通用区块标题 ---- */
.section-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--color-text-primary, #2D2A26);
  margin-bottom: 20px;
  display: block;
}

/* ---- 角色选择 ---- */
.role-options {
  display: flex;
  gap: 16px;
  margin-bottom: 32px;
}

.role-card {
  flex: 1;
  background: var(--color-bg-card, #FFFFFF);
  border-radius: var(--radius-xl, 22px);
  padding: 26px 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  border: 2.5px solid transparent;
  box-shadow: var(--shadow-card, 0 2px 14px rgba(160, 120, 90, 0.06));
  transition: all 0.28s ease;
}

.role-card.active {
  border-color: var(--color-primary, #FF7A50);
  background: linear-gradient(180deg, rgba(255, 122, 80, 0.08) 0%, rgba(255, 183, 120, 0.06) 100%);
  box-shadow: var(--shadow-blob, 0 6px 24px rgba(255, 122, 80, 0.18));
  transform: translateY(-2px);
}

.role-icon {
  font-size: 38px;
  margin-bottom: 10px;
}

.role-label {
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text-primary, #2D2A26);
  margin-bottom: 4px;
}

.role-desc {
  font-size: 12px;
  color: var(--color-text-tertiary, #A0978E);
}

/* ---- 登录表单 - 毛玻璃质感 ---- */
.login-form {
  background: rgba(255, 255, 255, 0.82);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border-radius: var(--radius-xl, 24px);
  padding: 28px 22px;
  box-shadow:
    0 4px 24px rgba(180, 120, 70, 0.07),
    0 1px 3px rgba(180, 120, 70, 0.04),
    inset 0 1px 0 rgba(255, 255, 255, 0.6);
  border: 1px solid rgba(255, 200, 170, 0.18);
}

/* ---- 输入框 ---- */
.input-group {
  margin-bottom: 20px;
}

.input-label {
  font-size: 14px;
  font-weight: 500;
  color: var(--color-text-secondary, #6B5E52);
  margin-bottom: 8px;
  display: block;
}

.input-field {
  width: 100%;
  height: 50px;
  background: var(--color-primary-bg, #FFF3ED);
  border-radius: var(--radius-lg, 16px);
  padding: 0 18px;
  font-size: 15px;
  font-family: var(--font-family, inherit);
  color: var(--color-text-primary, #2D2A26);
  border: 1.5px solid var(--color-border, rgba(255, 160, 120, 0.18));
  transition: border-color 0.2s, box-shadow 0.2s;
}

.input-field:focus {
  border-color: var(--color-primary, #FF7A50);
  box-shadow: 0 0 0 3px rgba(255, 122, 80, 0.12);
}

/* ---- 验证码行 ---- */
.code-row {
  display: flex;
  gap: 12px;
}

.code-input {
  flex: 1;
}

.btn-code {
  width: 120px;
  height: 50px;
  background: var(--color-primary-bg, #FFF3ED);
  color: var(--color-primary, #FF7A50);
  border-radius: var(--radius-lg, 16px);
  font-size: 14px;
  font-weight: 500;
  font-family: var(--font-family, inherit);
  border: 1.5px solid rgba(255, 122, 80, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.btn-code[disabled] {
  color: var(--color-text-tertiary, #BFB5AC);
  background: rgba(200, 180, 170, 0.10);
  border-color: transparent;
}

/* ---- 隐私协议 ---- */
.privacy-check {
  display: flex;
  align-items: flex-start;
  margin-bottom: 24px;
  gap: 8px;
}

.privacy-text {
  font-size: 12px;
  color: var(--color-text-secondary, #6B5E52);
  line-height: 1.6;
  flex: 1;
}

.link {
  color: var(--color-primary, #FF7A50);
  font-weight: 500;
}

/* ---- 主按钮 - 珊瑚渐变 3D ---- */
.btn-primary {
  width: 100%;
  height: 52px;
  background: linear-gradient(135deg, #FF8A65 0%, #FF6B3D 100%);
  color: #fff;
  border-radius: var(--radius-full, 26px);
  font-size: 16px;
  font-weight: 600;
  font-family: var(--font-family, inherit);
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
  box-shadow:
    0 6px 20px rgba(255, 107, 61, 0.30),
    0 2px 6px rgba(255, 107, 61, 0.18);
  transition: transform 0.15s, box-shadow 0.15s;
  letter-spacing: 0.5px;
}

.btn-primary:active {
  transform: translateY(1px);
  box-shadow:
    0 3px 10px rgba(255, 107, 61, 0.22),
    0 1px 3px rgba(255, 107, 61, 0.12);
}

.btn-primary[disabled] {
  opacity: 0.45;
  box-shadow: none;
  transform: none;
}

/* ---- 分隔线 ---- */
.divider {
  display: flex;
  align-items: center;
  margin: 20px 0;
  gap: 12px;
}

.divider-line {
  flex: 1;
  height: 1px;
  background: var(--color-border, rgba(200, 180, 170, 0.18));
}

.divider-text {
  font-size: 12px;
  color: var(--color-text-tertiary, #BFB5AC);
}

/* ---- 微信按钮 ---- */
.btn-wechat {
  width: 100%;
  height: 50px;
  background: rgba(7, 193, 96, 0.06);
  color: #07c160;
  border-radius: var(--radius-full, 25px);
  font-size: 15px;
  font-weight: 600;
  font-family: var(--font-family, inherit);
  border: 1.5px solid rgba(7, 193, 96, 0.18);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-bottom: 12px;
  transition: all 0.2s;
}

.wx-icon {
  font-size: 20px;
}

/* ---- 返回按钮 ---- */
.btn-back {
  width: 100%;
  height: 44px;
  background: transparent;
  color: var(--color-text-tertiary, #A0978E);
  border-radius: var(--radius-full, 22px);
  font-size: 14px;
  font-family: var(--font-family, inherit);
  border: none;
  transition: color 0.2s;
}

/* ---- 使用时间弹窗 ---- */
.time-limit-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(45, 42, 38, 0.45);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 40px;
}

.modal-content {
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-radius: var(--radius-xl, 24px);
  padding: 30px 28px;
  width: 100%;
  max-width: 320px;
  box-shadow: 0 12px 40px rgba(180, 120, 70, 0.12);
}

.modal-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary, #2D2A26);
  display: block;
  text-align: center;
  margin-bottom: 16px;
}

.modal-text {
  font-size: 14px;
  color: var(--color-text-secondary, #6B5E52);
  line-height: 1.7;
  display: block;
  margin-bottom: 20px;
}
</style>
