<template>
  <view class="fav-page">
    <view class="page-header">
      <text class="back-btn" @click="goBack">←</text>
      <text class="page-title">我的收藏</text>
      <text class="placeholder"></text>
    </view>

    <view v-if="papers.length > 0" class="paper-list">
      <view
        v-for="paper in papers"
        :key="paper.paper_id"
        class="paper-card"
        @click="goToDetail(paper.paper_id)"
      >
        <view class="card-header">
          <text class="paper-title">{{ paper.title }}</text>
          <text class="level-tag" :class="paper.level">{{ paper.level_label }}</text>
        </view>
        <view class="paper-tags">
          <text class="tag">{{ paper.year }}年</text>
          <text class="tag">{{ paper.paper_type_label }}</text>
          <text class="tag">{{ paper.district }}</text>
          <text class="tag">{{ paper.question_count }}题</text>
        </view>
        <view class="paper-footer">
          <text class="difficulty" :class="paper.difficulty">{{ paper.difficulty }}</text>
          <text class="action-btn" @click.stop="toggleFav(paper.paper_id)">取消收藏</text>
        </view>
      </view>
    </view>

    <view v-else class="empty-state">
      <text class="empty-icon">☆</text>
      <text class="empty-text">暂无收藏试卷</text>
      <text class="empty-sub">去试卷库发现喜欢的试卷吧</text>
      <button class="go-btn" @click="goToList">去试卷库</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { getFavorites, removeFavorite } from '@/services/api'
import { storage, USER_KEY } from '@/utils/storage'

const papers = ref<any[]>([])

onMounted(() => {
  loadFavorites()
})

async function loadFavorites() {
  const user = storage.get<{ user_id?: string }>(USER_KEY)
  if (!user?.user_id) {
    papers.value = []
    return
  }
  uni.showLoading({ title: '加载中...' })
  try {
    papers.value = await getFavorites(user.user_id)
  } catch (e) {
    uni.showToast({ title: '加载失败', icon: 'none' })
  }
  uni.hideLoading()
}

async function toggleFav(paperId: string) {
  const user = storage.get<{ user_id?: string }>(USER_KEY)
  if (!user?.user_id) return
  try {
    await removeFavorite(user.user_id, paperId)
    papers.value = papers.value.filter(p => p.paper_id !== paperId)
    uni.showToast({ title: '已取消收藏', icon: 'none' })
  } catch (e) {
    uni.showToast({ title: '操作失败', icon: 'none' })
  }
}

function goToDetail(paperId: string) {
  uni.navigateTo({ url: `/pages/paper/detail?paperId=${paperId}` })
}

function goBack() {
  uni.navigateBack()
}

function goToList() {
  uni.switchTab({ url: '/pages/paper/list' })
}
</script>

<style scoped>
.fav-page {
  min-height: 100vh;
  background: #f5f7fa;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: #fff;
  border-bottom: 1px solid #f0f0f0;
}

.back-btn {
  font-size: 20px;
  color: #333;
  width: 40px;
}

.page-title {
  font-size: 17px;
  font-weight: 700;
  color: #1a1a1a;
}

.placeholder {
  width: 40px;
}

.paper-list {
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.paper-card {
  background: #fff;
  border-radius: 12px;
  padding: 16px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 10px;
}

.paper-title {
  font-size: 15px;
  font-weight: 600;
  color: #1a1a1a;
  flex: 1;
  padding-right: 10px;
  line-height: 1.5;
}

.level-tag {
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 6px;
  font-weight: 600;
  flex-shrink: 0;
}

.level-tag.first {
  background: #fff2f0;
  color: #ff4d4f;
}

.level-tag.second {
  background: #fff7e6;
  color: #fa8c16;
}

.level-tag.district {
  background: #f0f6ff;
  color: #2b7efb;
}

.paper-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.tag {
  font-size: 12px;
  color: #888;
  background: #f5f5f5;
  padding: 3px 10px;
  border-radius: 6px;
}

.paper-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.difficulty {
  font-size: 12px;
  padding: 3px 10px;
  border-radius: 6px;
}

.difficulty.简单 {
  background: #f6ffed;
  color: #52c41a;
}

.difficulty.中等 {
  background: #fffbe6;
  color: #faad14;
}

.difficulty.较难 {
  background: #fff2f0;
  color: #ff4d4f;
}

.action-btn {
  font-size: 13px;
  color: #ff6b6b;
  padding: 4px 12px;
  border: 1px solid #ff6b6b;
  border-radius: 8px;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 100px;
  gap: 10px;
}

.empty-icon {
  font-size: 48px;
  color: #ddd;
}

.empty-text {
  font-size: 16px;
  color: #999;
  font-weight: 600;
}

.empty-sub {
  font-size: 13px;
  color: #bbb;
}

.go-btn {
  margin-top: 16px;
  padding: 10px 32px;
  background: linear-gradient(135deg, #2b7efb, #1a5fd6);
  color: #fff;
  border-radius: 24px;
  font-size: 14px;
  font-weight: 600;
  border: none;
}
</style>
