<template>
  <view class="paper-detail-page" v-if="paper">
    <view class="detail-header">
      <view class="header-top">
        <text class="paper-title">{{ paper.title }}</text>
        <text class="fav-btn" @click="toggleFav">{{ isFav ? '★' : '☆' }}</text>
      </view>
      <view class="paper-tags">
        <text class="tag">{{ paper.year }}年</text>
        <text class="tag">{{ paper.paper_type_label }}</text>
        <text class="tag">{{ paper.level_label }}</text>
        <text class="tag">{{ paper.district }}</text>
      </view>
      <view class="paper-info">
        <text class="info-item">学校：{{ paper.school_name }}</text>
        <text class="info-item">年级：{{ paper.grade }}年级</text>
        <text class="info-item">题量：{{ paper.question_count }}题</text>
        <text class="info-item">教材：{{ textbookVersion }}</text>
      </view>
    </view>

    <!-- 试卷预览 -->
    <view class="preview-section">
      <text class="section-title">试卷预览</text>
      <view class="question-list">
        <view
          v-for="(q, idx) in questions"
          :key="q.q_id"
          class="question-item"
        >
          <text class="q-num">{{ idx + 1 }}.</text>
          <view class="q-body">
            <text class="q-content">{{ q.content }}</text>
            <view v-if="q.options" class="q-options">
              <text v-for="opt in q.options" :key="opt" class="q-opt">{{ opt }}</text>
            </view>
            <text class="q-kp">【{{ q.knowledge_point }}】</text>
          </view>
        </view>
        <view v-if="questions.length === 0" class="preview-empty">
          <text class="empty-icon">📄</text>
          <text class="empty-text">暂无题目数据</text>
        </view>
      </view>
    </view>

    <view class="action-bar">
      <button class="btn-secondary" @click="downloadPDF">
        <text class="btn-icon">⬇️</text>
        下载PDF
      </button>
      <button class="btn-primary" @click="startAnswer">
        在线作答
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { getPaperDetail, getPaperQuestions, addFavorite, removeFavorite, getFavorites } from '@/services/api'
import { TEXTBOOK_VERSIONS } from '@/utils/constant'
import type { Paper, Question } from '@/services/mock'
import { storage, USER_KEY } from '@/utils/storage'
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'

const paper = ref<Paper | null>(null)
const questions = ref<Question[]>([])
const isFav = ref(false)

const textbookVersion = computed(() => {
  if (!paper.value) return ''
  return TEXTBOOK_VERSIONS[paper.value.subject as keyof typeof TEXTBOOK_VERSIONS] || ''
})

onLoad((options) => {
  if (options?.paperId) loadPaper(options.paperId)
})

async function loadPaper(paperId: string) {
  uni.showLoading({ title: '加载中...' })
  try {
    const [p, qs] = await Promise.all([
      getPaperDetail(paperId),
      getPaperQuestions(paperId),
    ])
    if (p) paper.value = p
    questions.value = qs || []
    await loadFavStatus(paperId)
  } catch (e) {
    uni.showToast({ title: '加载失败', icon: 'none' })
  }
  uni.hideLoading()
}

async function loadFavStatus(paperId: string) {
  const user = storage.get<{ user_id?: string }>(USER_KEY)
  if (!user?.user_id) return
  try {
    const list = await getFavorites(user.user_id)
    isFav.value = list.some((p: any) => p.paper_id === paperId)
  } catch (e) {
    // ignore
  }
}

async function toggleFav() {
  const user = storage.get<{ user_id?: string }>(USER_KEY)
  if (!user?.user_id) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return
  }
  if (!paper.value) return
  if (isFav.value) {
    isFav.value = false
    await removeFavorite(user.user_id, paper.value.paper_id).catch(() => {})
    uni.showToast({ title: '已取消收藏', icon: 'none' })
  } else {
    isFav.value = true
    await addFavorite(user.user_id, paper.value.paper_id).catch(() => {})
    uni.showToast({ title: '已收藏', icon: 'none' })
  }
}

async function downloadPDF() {
  if (!paper.value || questions.value.length === 0) {
    uni.showToast({ title: '暂无试卷内容', icon: 'none' })
    return
  }

  uni.showLoading({ title: '生成PDF中...', mask: true })

  try {
    const printDiv = document.createElement('div')
    printDiv.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:794px;background:#fff;padding:40px;font-family:"Microsoft YaHei",sans-serif;line-height:1.8;color:#333;'

    const questionHtml = questions.value.map((q, i) => `
      <div style="margin-bottom:18px;padding:14px;background:#f8f9fa;border-radius:8px;">
        <div style="font-size:14px;font-weight:bold;color:#2b7efb;margin-bottom:6px;">${i + 1}. ${q.knowledge_point}</div>
        <div style="font-size:14px;color:#333;white-space:pre-wrap;margin-bottom:8px;">${q.content.replace(/\n/g, '<br>')}</div>
        ${q.options ? `<div style="padding-left:12px;display:flex;flex-direction:column;gap:4px;">${q.options.map((opt: string) => `<div style="font-size:13px;color:#555;">${opt}</div>`).join('')}</div>` : ''}
      </div>
    `).join('')

    printDiv.innerHTML = `
      <div style="text-align:center;margin-bottom:24px;">
        <div style="font-size:20px;font-weight:bold;color:#1a1a1a;margin-bottom:8px;">${paper.value.title}</div>
        <div style="font-size:12px;color:#666;">学校：${paper.value.school_name || '未知'} | 年级：${paper.value.grade}年级 | 题量：${paper.value.question_count}题</div>
      </div>
      ${questionHtml}
    `

    document.body.appendChild(printDiv)

    const canvas = await html2canvas(printDiv, { scale: 2, useCORS: true })
    document.body.removeChild(printDiv)

    const imgData = canvas.toDataURL('image/png')
    const pdf = new jsPDF('p', 'mm', 'a4')

    const pageWidth = 210
    const pageHeight = 297
    const imgWidth = pageWidth
    const imgHeight = (canvas.height * imgWidth) / canvas.width

    let heightLeft = imgHeight
    let position = 0

    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
    heightLeft -= pageHeight

    while (heightLeft > 0) {
      position = heightLeft - imgHeight
      pdf.addPage()
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
      heightLeft -= pageHeight
    }

    pdf.save(`${paper.value.title}.pdf`)
    uni.hideLoading()
    uni.showToast({ title: 'PDF下载成功', icon: 'success' })
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: 'PDF生成失败', icon: 'none' })
  }
}

function startAnswer() {
  if (!paper.value) return
  uni.navigateTo({
    url: `/pages/paper/answer?paperId=${paper.value.paper_id}&subject=${paper.value.subject}`,
  })
}
</script>

<style scoped>
.paper-detail-page {
  min-height: 100vh;
  background: var(--color-bg-page);
  padding-bottom: 100px;
}

.detail-header {
  background: var(--color-bg-card);
  padding: 20px 16px;
  margin-bottom: 12px;
}

.header-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12px;
}

.paper-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  flex: 1;
  padding-right: 12px;
}

.fav-btn {
  font-size: 24px;
  color: var(--color-primary);
}

.paper-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.tag {
  font-size: 12px;
  color: var(--color-primary);
  background: var(--color-primary-bg);
  padding: 4px 10px;
  border-radius: var(--radius-md);
}

.paper-info {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.info-item {
  font-size: 13px;
  color: var(--color-text-secondary);
}

.preview-section {
  background: var(--color-bg-card);
  padding: 20px 16px;
}

.section-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-bottom: 16px;
  display: block;
}

.question-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.question-item {
  display: flex;
  gap: 8px;
  padding: 12px;
  background: var(--color-bg-page);
  border-radius: var(--radius-lg);
}

.q-num {
  font-size: 15px;
  font-weight: 700;
  color: var(--color-primary);
  flex-shrink: 0;
  min-width: 24px;
}

.q-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
}

.q-content {
  font-size: 14px;
  color: var(--color-text-primary);
  line-height: 1.6;
}

.q-options {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.q-opt {
  font-size: 13px;
  color: var(--color-text-secondary);
  padding: 4px 0;
}

.q-kp {
  font-size: 12px;
  color: var(--color-primary);
  background: var(--color-primary-bg);
  padding: 2px 8px;
  border-radius: var(--radius-md);
  width: fit-content;
}

.preview-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 20px;
  gap: 8px;
}

.empty-icon {
  font-size: 40px;
}

.empty-text {
  font-size: 14px;
  color: var(--color-text-tertiary);
}

.action-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: var(--color-bg-card);
  padding: 12px 16px;
  display: flex;
  gap: 12px;
  border-top: 1px solid var(--color-border);
}

.btn-secondary {
  flex: 1;
  height: 48px;
  background: var(--color-bg-page);
  color: var(--color-text-secondary);
  border-radius: var(--radius-lg);
  font-size: 15px;
  font-weight: 600;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.btn-primary {
  flex: 1;
  height: 48px;
  background: linear-gradient(135deg, var(--color-primary), var(--color-primary-dark));
  color: #fff;
  border-radius: var(--radius-lg);
  font-size: 15px;
  font-weight: 600;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 18px rgba(255, 107, 74, 0.22);
}

.btn-icon {
  font-size: 16px;
}
</style>
