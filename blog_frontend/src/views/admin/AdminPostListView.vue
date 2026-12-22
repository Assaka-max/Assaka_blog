<template>
  <main class="posts-admin">
    <header class="page-head">
      <div>
        <p class="eyebrow">CONTENT</p>
        <h1>文章管理</h1>
        <p class="page-desc">共 {{ total }} 篇文章{{ hasFilters ? '（当前筛选结果）' : '' }}</p>
      </div>
      <RouterLink :to="{ name: 'adminPostNew' }" class="adm-btn adm-btn-primary write-button">
        <span aria-hidden="true">＋</span> 写新文章
      </RouterLink>
    </header>

    <section class="adm-panel list-panel">
      <div class="toolbar">
        <div class="tabs" role="group" aria-label="按状态筛选">
          <button
            v-for="tab in tabs"
            :key="tab.value"
            type="button"
            class="tab-button"
            :class="{ active: activeStatus === tab.value }"
            :aria-pressed="activeStatus === tab.value"
            @click="selectStatus(tab.value)"
          >
            {{ tab.label }}
          </button>
        </div>

        <form class="search-form" role="search" @submit.prevent="submitSearch">
          <input
            v-model="keywordInput"
            class="adm-input search-input"
            type="search"
            placeholder="搜索标题、slug 或摘要"
            aria-label="搜索文章"
          />
          <button type="submit" class="adm-btn adm-btn-secondary adm-btn-sm">搜索</button>
          <button
            v-if="hasFilters"
            type="button"
            class="adm-btn adm-btn-ghost adm-btn-sm"
            @click="clearFilters"
          >
            清除筛选
          </button>
        </form>
      </div>

      <div v-if="notice || actionError" class="list-notices">
        <p v-if="notice" class="adm-alert adm-alert-success" role="status">{{ notice }}</p>
        <p v-if="actionError" class="adm-alert adm-alert-error" role="alert">{{ actionError }}</p>
      </div>

      <div v-if="loading" class="state">正在加载文章…</div>

      <div v-else-if="error" class="state error-state" role="alert">
        <p>{{ error }}</p>
        <button type="button" class="adm-btn adm-btn-ghost adm-btn-sm" @click="load">重试</button>
      </div>

      <div v-else-if="posts.length === 0" class="state empty-state">
        <template v-if="hasFilters">
          <p>没有找到匹配的文章。</p>
          <button type="button" class="adm-btn adm-btn-ghost adm-btn-sm" @click="clearFilters">
            清除筛选
          </button>
        </template>
        <template v-else>
          <p>还没有文章，写下第一篇吧。</p>
          <RouterLink :to="{ name: 'adminPostNew' }" class="adm-btn adm-btn-primary adm-btn-sm">
            写第一篇文章
          </RouterLink>
        </template>
      </div>

      <ul v-else class="post-rows">
        <li v-for="post in posts" :key="post.id" class="post-row">
          <div class="post-main">
            <div class="post-title-line">
              <span
                class="adm-badge"
                :class="post.status === 1 ? 'adm-badge-published' : 'adm-badge-draft'"
              >
                {{ post.status === 1 ? '已发布' : '草稿' }}
              </span>
              <RouterLink
                :to="{ name: 'adminPostEdit', params: { id: post.id } }"
                class="post-title"
              >
                {{ post.title }}
              </RouterLink>
            </div>

            <p v-if="post.summary" class="post-summary">{{ post.summary }}</p>

            <div class="post-meta">
              <span>更新于 {{ formatDateTime(post.updatedAt) }}</span>
              <span v-if="post.status === 1 && post.publishedAt">
                发布 {{ formatDateTime(post.publishedAt) }}
              </span>
              <span>阅读 {{ post.viewCount }}</span>
              <span class="post-slug">/posts/{{ post.slug }}</span>
            </div>

            <ul v-if="post.tags.length > 0" class="tag-list">
              <li v-for="tag in post.tags" :key="tag.id" class="tag-pill">#{{ tag.name }}</li>
            </ul>
          </div>

          <div class="post-actions">
            <RouterLink
              :to="{ name: 'adminPostEdit', params: { id: post.id } }"
              class="adm-btn adm-btn-ghost adm-btn-sm"
            >
              编辑
            </RouterLink>
            <a
              v-if="post.status === 1"
              :href="postLink(post.slug)"
              target="_blank"
              rel="noopener"
              class="adm-btn adm-btn-ghost adm-btn-sm"
            >
              查看
            </a>
            <button
              type="button"
              class="adm-btn adm-btn-danger adm-btn-sm"
              :disabled="deletingId === post.id"
              @click="askDelete(post)"
            >
              {{ deletingId === post.id ? '删除中…' : '删除' }}
            </button>
          </div>
        </li>
      </ul>

      <footer v-if="totalPages > 1 && !loading && !error" class="pagination">
        <button
          type="button"
          class="adm-btn adm-btn-ghost adm-btn-sm"
          :disabled="page <= 1"
          @click="goTo(page - 1)"
        >
          上一页
        </button>
        <button
          v-for="p in totalPages"
          :key="p"
          type="button"
          class="adm-btn adm-btn-sm page-number"
          :class="p === page ? 'adm-btn-primary' : 'adm-btn-ghost'"
          :aria-current="p === page ? 'page' : undefined"
          @click="goTo(p)"
        >
          {{ p }}
        </button>
        <button
          type="button"
          class="adm-btn adm-btn-ghost adm-btn-sm"
          :disabled="page >= totalPages"
          @click="goTo(page + 1)"
        >
          下一页
        </button>
      </footer>
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  deleteAdminPost,
  getAdminPosts,
  type AdminPostListItem,
  type AdminPostListQuery,
} from '@/api/admin/posts'
import { getApiErrorMessage, isUnauthorizedError } from '@/api/admin/errors'
import { clearAdminSession } from '@/admin/session'

type StatusFilter = '' | 'draft' | 'published'

const PAGE_SIZE = 10

const route = useRoute()
const router = useRouter()

function readStatus(value: unknown): StatusFilter {
  return value === 'draft' || value === 'published' ? value : ''
}

function readPage(value: unknown): number {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1
}

const tabs: { label: string; value: StatusFilter }[] = [
  { label: '全部', value: '' },
  { label: '已发布', value: 'published' },
  { label: '草稿', value: 'draft' },
]

const posts = ref<AdminPostListItem[]>([])
const total = ref(0)
const page = ref(readPage(route.query.page))
const activeStatus = ref<StatusFilter>(readStatus(route.query.status))
const keywordInput = ref(typeof route.query.q === 'string' ? route.query.q : '')
const keyword = ref(keywordInput.value)
const loading = ref(true)
const error = ref('')
const notice = ref('')
const actionError = ref('')
const deletingId = ref<number | null>(null)

let requestSequence = 0

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const hasFilters = computed(() => activeStatus.value !== '' || keyword.value !== '')

function postLink(slug: string) {
  return `/posts/${encodeURIComponent(slug)}`
}

function formatDateTime(value: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${d} ${hh}:${mm}`
}

function buildQuery(): Record<string, string> {
  const query: Record<string, string> = {}
  if (activeStatus.value) query.status = activeStatus.value
  if (keyword.value) query.q = keyword.value
  if (page.value > 1) query.page = String(page.value)
  return query
}

function syncUrl() {
  return router.replace({ name: 'adminPosts', query: buildQuery() })
}

function redirectToLogin() {
  clearAdminSession()
  return router.replace({ name: 'adminLogin', query: { redirect: route.fullPath } })
}

async function load() {
  const sequence = ++requestSequence
  loading.value = true
  error.value = ''
  try {
    const query: AdminPostListQuery = { page: page.value, pageSize: PAGE_SIZE }
    if (activeStatus.value) query.status = activeStatus.value
    if (keyword.value) query.q = keyword.value

    const result = await getAdminPosts(query)
    if (sequence !== requestSequence) return

    posts.value = result.list
    total.value = result.total
  } catch (e) {
    if (sequence !== requestSequence) return
    if (isUnauthorizedError(e)) {
      await redirectToLogin()
      return
    }
    error.value = getApiErrorMessage(e, '文章列表加载失败')
  } finally {
    if (sequence === requestSequence) loading.value = false
  }
}

async function selectStatus(value: StatusFilter) {
  if (activeStatus.value === value) return
  activeStatus.value = value
  page.value = 1
  notice.value = ''
  actionError.value = ''
  await syncUrl()
  await load()
}

async function submitSearch() {
  keyword.value = keywordInput.value.trim()
  page.value = 1
  notice.value = ''
  actionError.value = ''
  await syncUrl()
  await load()
}

async function clearFilters() {
  activeStatus.value = ''
  keywordInput.value = ''
  keyword.value = ''
  page.value = 1
  notice.value = ''
  actionError.value = ''
  await syncUrl()
  await load()
}

async function goTo(target: number) {
  if (target < 1 || target > totalPages.value || target === page.value) return
  page.value = target
  notice.value = ''
  actionError.value = ''
  await syncUrl()
  await load()
}

async function askDelete(post: AdminPostListItem) {
  if (deletingId.value !== null) return
  const confirmed = window.confirm(`确定删除《${post.title}》吗？\n删除后无法恢复，文章的标签关联也会一并删除。`)
  if (!confirmed) return

  deletingId.value = post.id
  actionError.value = ''
  notice.value = ''
  try {
    await deleteAdminPost(post.id)
    notice.value = `已删除《${post.title}》。`
    if (posts.value.length === 1 && page.value > 1) page.value -= 1
    await syncUrl()
    await load()
  } catch (e) {
    if (isUnauthorizedError(e)) {
      await redirectToLogin()
      return
    }
    actionError.value = getApiErrorMessage(e, '删除失败，请稍后重试')
  } finally {
    deletingId.value = null
  }
}

onMounted(() => {
  void load()
})
</script>

<style scoped>
.posts-admin {
  max-width: 1120px;
  margin: 0 auto;
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  margin-bottom: 22px;
}

.eyebrow {
  margin: 0 0 6px;
  color: var(--color-primary);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.18em;
}

h1 {
  margin: 0;
  font-size: clamp(24px, 2.4vw, 30px);
  font-weight: 700;
  letter-spacing: -0.02em;
}

.page-desc {
  margin: 7px 0 0;
  color: var(--admin-muted);
  font-size: 13px;
}

.write-button {
  padding: 10px 18px;
}

.list-panel {
  overflow: hidden;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--admin-border);
}

.tabs {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: 10px;
  background: var(--admin-soft);
}

.tab-button {
  padding: 6px 14px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--admin-muted);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}

.tab-button:hover {
  color: var(--text-color);
}

.tab-button.active {
  background: var(--bg-color);
  color: var(--text-color);
  font-weight: 600;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

.search-form {
  display: flex;
  align-items: center;
  gap: 7px;
}

.search-input {
  width: 230px;
  padding: 7px 11px;
  font-size: 13px;
}

.list-notices {
  padding: 14px 18px 0;
}

.list-notices .adm-alert {
  margin-bottom: 10px;
}

.state {
  padding: 56px 20px;
  color: var(--admin-muted);
  font-size: 14px;
  text-align: center;
}

.state p {
  margin: 0 0 12px;
}

.error-state {
  color: var(--admin-danger);
}

.post-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  padding: 19px 22px;
  border-bottom: 1px solid var(--admin-border);
  transition: background-color 0.16s ease;
}

.post-row:hover {
  background: color-mix(in srgb, var(--admin-soft) 65%, transparent);
}

.post-row:last-child {
  border-bottom: none;
}

.post-main {
  min-width: 0;
  flex: 1;
}

.post-title-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
}

.post-title {
  color: var(--text-color);
  font-size: 17px;
  font-weight: 600;
  line-height: 1.5;
  text-decoration: none;
  overflow-wrap: anywhere;
  transition: color 0.16s ease;
}

.post-title:hover {
  color: var(--color-primary);
}

.post-summary {
  display: -webkit-box;
  margin: 7px 0 0;
  overflow: hidden;
  color: var(--admin-muted);
  font-size: 13px;
  line-height: 1.65;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.post-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: 8px;
  color: var(--admin-muted);
  font-size: 12px;
  line-height: 1.6;
}

.post-slug {
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  opacity: 0.85;
  overflow-wrap: anywhere;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
}

.tag-pill {
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--admin-soft);
  color: var(--admin-muted);
  font-size: 12px;
  line-height: 1.7;
}

.post-actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  padding-top: 1px;
}

.pagination {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 18px;
  border-top: 1px solid var(--admin-border);
}

.page-number {
  min-width: 34px;
  padding-left: 8px;
  padding-right: 8px;
}

@media (max-width: 760px) {
  .toolbar {
    align-items: stretch;
  }

  .tabs {
    align-self: flex-start;
  }

  .search-form {
    width: 100%;
  }

  .search-input {
    flex: 1;
    width: auto;
    min-width: 0;
  }

  .post-row {
    flex-direction: column;
    gap: 14px;
    padding: 17px 16px;
  }

  .post-actions {
    flex-wrap: wrap;
  }
}
</style>
