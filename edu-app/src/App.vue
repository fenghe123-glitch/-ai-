<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

const tabs = [
  { path: '/pages/index/index', text: '首页', icon: '🏠' },
  { path: '/pages/paper/list', text: '试卷', icon: '📚' },
  { path: '/pages/error-book/error-book', text: '错题', icon: '📝' },
  { path: '/pages/parent/parent', text: '家长', icon: '👨‍👩‍👧' },
]

const currentPath = computed(() => route.path)
const showTabBar = computed(() => tabs.some(t => t.path === route.path))

function switchTab(path: string) {
  router.replace(path)
}
</script>

<template>
  <div class="app-root">
    <router-view />

    <!-- 浮动胶囊导航栏（温暖圆润风格） -->
    <div class="float-nav-bubble" v-if="showTabBar">
      <div
        v-for="tab in tabs"
        :key="tab.path"
        class="nav-item"
        :class="{ active: currentPath === tab.path }"
        @click="switchTab(tab.path)"
      >
        <span class="nav-icon">{{ tab.icon }}</span>
        <span class="nav-text">{{ tab.text }}</span>
      </div>
    </div>
  </div>
</template>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Rounded', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
  background-color: var(--color-bg-page, #FFF9F5);
  color: var(--color-text-primary, #2D1B12);
  font-size: 16px;
  -webkit-font-smoothing: antialiased;
  -webkit-tap-highlight-color: transparent;
}

view {
  display: block;
}

.app-root {
  min-height: 100vh;
  padding-top: env(safe-area-inset-top, 0px);
}

/* 浮动胶囊导航栏 */
.float-nav-bubble {
  position: fixed;
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  justify-content: space-around;
  gap: 4px;
  width: calc(100% - 40px);
  max-width: 360px;
  height: 64px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: var(--radius-xl, 28px);
  box-shadow: var(--shadow-float, 0 8px 32px rgba(45, 27, 18, 0.08));
  z-index: 1000;
  padding: 0 8px;
}

.nav-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  height: 100%;
  cursor: pointer;
  border-radius: var(--radius-lg, 20px);
  transition: all var(--transition-fast, 150ms ease);
}

.nav-item.active {
  background: var(--color-primary, #FF6B4A);
  box-shadow: var(--shadow-blob, 0 4px 0 rgba(45, 27, 18, 0.12));
  transform: scale(0.95);
}

.nav-icon {
  font-size: 20px;
  line-height: 1;
}

.nav-text {
  font-size: 11px;
  color: var(--color-text-tertiary, #B8ADA6);
  font-weight: 500;
}

.nav-item.active .nav-text {
  color: var(--color-text-inverse, #FFFFFF);
  font-weight: 600;
}
</style>
