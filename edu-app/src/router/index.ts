import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  { path: '/', redirect: '/pages/index/index' },
  {
    path: '/pages/login/login',
    component: () => import('@/pages/login/login.vue'),
    meta: { title: '登录/注册' },
  },
  {
    path: '/pages/login/grade-select',
    component: () => import('@/pages/login/grade-select.vue'),
    meta: { title: '选择年级' },
  },
  {
    path: '/pages/index/index',
    component: () => import('@/pages/index/index.vue'),
    meta: { title: '首页', tabBar: true },
  },
  {
    path: '/pages/paper/list',
    component: () => import('@/pages/paper/list.vue'),
    meta: { title: '试卷库', tabBar: true },
  },
  {
    path: '/pages/paper/detail',
    component: () => import('@/pages/paper/detail.vue'),
    meta: { title: '试卷详情' },
  },
  {
    path: '/pages/paper/answer',
    component: () => import('@/pages/paper/answer.vue'),
    meta: { title: '在线作答' },
  },
  {
    path: '/pages/ai/search',
    component: () => import('@/pages/ai/search.vue'),
    meta: { title: 'AI搜题' },
  },
  {
    path: '/pages/ai/analysis',
    component: () => import('@/pages/ai/analysis.vue'),
    meta: { title: '题目解析' },
  },
  {
    path: '/pages/error-book/error-book',
    component: () => import('@/pages/error-book/error-book.vue'),
    meta: { title: '错题本', tabBar: true },
  },
  {
    path: '/pages/parent/parent',
    component: () => import('@/pages/parent/parent.vue'),
    meta: { title: '家长中心', tabBar: true },
  },
  {
    path: '/pages/parent/bind',
    component: () => import('@/pages/parent/bind.vue'),
    meta: { title: '亲子绑定' },
  },
  {
    path: '/pages/paper/favorites',
    component: () => import('@/pages/paper/favorites.vue'),
    meta: { title: '我的收藏' },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to, from, next) => {
  if (to.meta?.title) {
    document.title = to.meta.title as string
  }
  next()
})

export default router
