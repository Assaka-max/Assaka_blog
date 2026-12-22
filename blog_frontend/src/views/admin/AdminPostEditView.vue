<template>
  <main class="editor-page">
    <header class="editor-head">
      <div class="head-main">
        <RouterLink :to="{ name: 'adminPosts' }" class="back-link">← 文章列表</RouterLink>
        <div class="title-line">
          <h1>{{ isNew ? '写新文章' : '编辑文章' }}</h1>
          <span
            v-if="!isNew && !loading && !loadError"
            class="adm-badge"
            :class="form.status === 1 ? 'adm-badge-published' : 'adm-badge-draft'"
          >
            {{ form.status === 1 ? '已发布' : '草稿' }}
          </span>
        </div>
        <p v-if="!isNew && !loading && !loadError" class="submeta">
          创建于 {{ formatDateTime(createdAt) }}
          <template v-if="publishedAt"> · 发布于 {{ formatDateTime(publishedAt) }}</template>
          <template v-if="updatedAt"> · 最近更新 {{ formatDateTime(updatedAt) }}</template>
          · 阅读 {{ viewCount }}
        </p>
      </div>

      <div v-if="!loading && !loadError" class="head-actions">
        <button type="button" class="adm-btn adm-btn-secondary" :disabled="saving" @click="secondaryAction">
          {{ secondaryLabel }}
        </button>
        <button type="button" class="adm-btn adm-btn-primary" :disabled="saving" @click="primaryAction">
          {{ primaryLabel }}
        </button>
      </div>
    </header>

    <p v-if="actionError" class="adm-alert adm-alert-error" role="alert">{{ actionError }}</p>
    <p v-if="notice" class="adm-alert adm-alert-success" role="status">
      <span>{{ notice }}</span>
      <a
        v-if="lastSavedPost && lastSavedPost.status === 1"
        :href="postLink(lastSavedPost.slug)"
        target="_blank"
        rel="noopener"
      >
        查看文章 ↗
      </a>
    </p>

    <div v-if="loading" class="adm-panel state-panel">正在加载文章…</div>

    <div v-else-if="loadError" class="adm-panel state-panel error-panel" role="alert">
      <p>{{ loadError }}</p>
      <div class="state-actions">
        <button type="button" class="adm-btn adm-btn-secondary adm-btn-sm" @click="initialize">重试</button>
        <RouterLink :to="{ name: 'adminPosts' }" class="adm-btn adm-btn-ghost adm-btn-sm">
          返回文章列表
        </RouterLink>
      </div>
    </div>

    <template v-else>
      <section class="adm-panel meta-panel">
        <div class="field">
          <label for="post-title">标题 <span class="required" aria-hidden="true">*</span></label>
          <input
            id="post-title"
            ref="titleInput"
            v-model="form.title"
            class="adm-input title-input"
            type="text"
            maxlength="255"
            placeholder="输入文章标题"
            :disabled="saving"
            autocomplete="off"
          />
        </div>

        <div class="meta-grid">
          <div class="field">
            <label for="post-slug">
              Slug <span class="label-hint">（文章链接的一部分）</span>
            </label>
            <div class="slug-row">
              <span class="slug-prefix" aria-hidden="true">/posts/</span>
              <input
                id="post-slug"
                ref="slugInput"
                v-model="form.slug"
                class="adm-input slug-input"
                type="text"
                maxlength="200"
                placeholder="hello-world"
                spellcheck="false"
                autocapitalize="off"
                autocomplete="off"
                :disabled="saving"
                @input="slugTouched = true"
              />
              <button
                v-if="isNew"
                type="button"
                class="adm-btn adm-btn-ghost adm-btn-sm"
                :disabled="saving"
                @click="regenerateSlug"
              >
                由标题生成
              </button>
            </div>
            <p class="field-hint">只能包含文字、数字和连字符（-）；发布后修改 slug 会改变文章链接。</p>
          </div>

          <div class="field">
            <label for="post-tags-input">
              标签 <span class="label-hint">（回车或逗号确认）</span>
            </label>
            <div class="tag-editor">
              <span v-for="tag in form.tags" :key="tag" class="tag-chip">
                <span>#{{ tag }}</span>
                <button
                  type="button"
                  class="tag-remove"
                  :aria-label="`移除标签 ${tag}`"
                  :disabled="saving"
                  @click="removeTag(tag)"
                >
                  ×
                </button>
              </span>
              <input
                id="post-tags-input"
                v-model="tagInput"
                class="tag-input"
                type="text"
                maxlength="50"
                placeholder="输入新标签后回车"
                aria-label="添加标签"
                :disabled="saving"
                @keydown="onTagKeydown"
                @blur="commitTagOnBlur"
              />
            </div>
            <p v-if="tagError" class="field-error" role="alert">{{ tagError }}</p>
            <div v-if="suggestedTags.length > 0" class="tag-suggestions">
              <span class="suggestion-label">已有标签</span>
              <button
                v-for="tag in suggestedTags"
                :key="tag.id"
                type="button"
                class="suggestion-chip"
                :disabled="saving"
                @click="addTag(tag.name)"
              >
                ＋ {{ tag.name }}
              </button>
            </div>
          </div>
        </div>

        <div class="field">
          <label for="post-summary">摘要 <span class="label-hint">（可选）</span></label>
          <textarea
            id="post-summary"
            v-model="form.summary"
            class="adm-input summary-input"
            rows="2"
            maxlength="500"
            placeholder="显示在文章列表卡片上，留空也可以"
            :disabled="saving"
          ></textarea>
          <div class="field-foot">
            <span>纯文本摘要，最多 500 个字符</span>
            <span>{{ form.summary.length }} / 500</span>
          </div>
        </div>
      </section>

      <section class="adm-panel workspace-card">
        <div class="workspace-bar">
          <div class="mobile-pane-tabs" role="group" aria-label="切换编辑或预览">
            <button
              type="button"
              :class="{ active: mobilePane === 'edit' }"
              :aria-pressed="mobilePane === 'edit'"
              @click="mobilePane = 'edit'"
            >
              编辑
            </button>
            <button
              type="button"
              :class="{ active: mobilePane === 'preview' }"
              :aria-pressed="mobilePane === 'preview'"
              @click="mobilePane = 'preview'"
            >
              预览
            </button>
          </div>

          <div class="markdown-toolbar" role="toolbar" aria-label="Markdown 工具栏">
            <button
              v-for="tool in markdownTools"
              :key="tool.title"
              type="button"
              class="tool-button"
              :title="tool.title"
              :aria-label="tool.title"
              :disabled="saving"
              @click="applyTool(tool)"
            >
              {{ tool.label }}
            </button>
          </div>

          <span class="shortcut-hint">Ctrl / ⌘ + S 保存</span>
        </div>

        <div class="workspace" :class="`show-${mobilePane}`">
          <section class="editor-pane" aria-label="Markdown 正文编辑">
            <div class="pane-label">
              <span>MARKDOWN</span>
              <span>{{ lineCount }} 行 · {{ charCount }} 字符</span>
            </div>
            <textarea
              ref="contentTextarea"
              v-model="form.content"
              class="content-input"
              placeholder="开始写正文……&#10;&#10;支持 Markdown：标题、列表、引用、代码块、表格、链接等。"
              spellcheck="false"
              :disabled="saving"
              @keydown="onContentKeydown"
            ></textarea>
          </section>

          <section class="preview-pane" aria-label="文章实时预览">
            <div class="pane-label">
              <span>预览</span>
              <span class="pane-hint">与前台使用同一套渲染器</span>
            </div>
            <div class="preview-scroll">
              <MarkdownPreview :content="form.content" />
            </div>
          </section>
        </div>
      </section>
    </template>
  </main>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import MarkdownPreview from '@/components/MarkdownPreview.vue'
import {
  createAdminPost,
  getAdminPost,
  updateAdminPost,
  type AdminPost,
  type AdminPostPayload,
} from '@/api/admin/posts'
import { getTagList } from '@/api/tag/tags'
import type { TagWithCount } from '@/api/tag/tags'
import { getApiErrorMessage, isUnauthorizedError } from '@/api/admin/errors'
import { clearAdminSession } from '@/admin/session'
import { adminHasUnsavedChanges } from '@/admin/ui-state'

type EditableStatus = 0 | 1

interface EditForm {
  title: string
  slug: string
  summary: string
  content: string
  status: EditableStatus
  tags: string[]
}

interface MarkdownTool {
  label: string
  title: string
  prefix: string
  suffix: string
  placeholder: string
  linePrefix?: boolean
}

const markdownTools: MarkdownTool[] = [
  { label: 'H2', title: '二级标题', prefix: '## ', suffix: '', placeholder: '标题', linePrefix: true },
  { label: 'H3', title: '三级标题', prefix: '### ', suffix: '', placeholder: '标题', linePrefix: true },
  { label: 'B', title: '加粗', prefix: '**', suffix: '**', placeholder: '加粗文本' },
  { label: 'I', title: '斜体', prefix: '*', suffix: '*', placeholder: '斜体文本' },
  { label: '代码', title: '行内代码', prefix: '`', suffix: '`', placeholder: 'code' },
  { label: '代码块', title: '代码块', prefix: '```\n', suffix: '\n```', placeholder: '代码' },
  { label: '引用', title: '引用', prefix: '> ', suffix: '', placeholder: '引用内容', linePrefix: true },
  { label: '列表', title: '无序列表', prefix: '- ', suffix: '', placeholder: '列表项', linePrefix: true },
  { label: '链接', title: '链接', prefix: '[', suffix: '](https://)', placeholder: '链接文字' },
]

const route = useRoute()
const router = useRouter()

const isNew = computed(() => !route.params.id)

const form = reactive<EditForm>({
  title: '',
  slug: '',
  summary: '',
  content: '',
  status: 0,
  tags: [],
})

const baseline = ref(JSON.stringify({ ...form, tags: [...form.tags] }))
const loading = ref(!isNew.value)
const loadError = ref('')
const actionError = ref('')
const notice = ref('')
const saving = ref(false)
const savingTarget = ref<EditableStatus | null>(null)
const slugTouched = ref(false)
const tagInput = ref('')
const tagError = ref('')
const availableTags = ref<TagWithCount[]>([])
const lastSavedPost = ref<AdminPost | null>(null)
const createdAt = ref<string | null>(null)
const updatedAt = ref<string | null>(null)
const publishedAt = ref<string | null>(null)
const viewCount = ref(0)
const mobilePane = ref<'edit' | 'preview'>('edit')
const titleInput = ref<HTMLInputElement | null>(null)
const slugInput = ref<HTMLInputElement | null>(null)
const contentTextarea = ref<HTMLTextAreaElement | null>(null)

function serializeForm() {
  return JSON.stringify({
    title: form.title,
    slug: form.slug,
    summary: form.summary,
    content: form.content,
    status: form.status,
    tags: form.tags,
  })
}

const isDirty = computed(() => serializeForm() !== baseline.value)

watch(
  isDirty,
  (dirty) => {
    adminHasUnsavedChanges.value = dirty
  },
  { immediate: true },
)

const charCount = computed(() => form.content.length)
const lineCount = computed(() => (form.content ? form.content.split('\n').length : 0))

const suggestedTags = computed(() =>
  availableTags.value
    .filter((tag) => !form.tags.some((selected) => sameTagName(selected, tag.name)))
    .slice(0, 14),
)

const primaryLabel = computed(() => {
  if (saving.value && savingTarget.value === 1) return form.status === 1 ? '保存中…' : '发布中…'
  return form.status === 1 ? '保存修改' : '发布文章'
})

const secondaryLabel = computed(() => {
  if (saving.value && savingTarget.value === 0) return '保存中…'
  return form.status === 1 ? '转为草稿' : '保存草稿'
})

watch(
  () => form.title,
  (title) => {
    if (isNew.value && !slugTouched.value) form.slug = slugifyTitle(title)
  },
)

function slugifyTitle(value: string): string {
  return value
    .trim()
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}-]+/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 200)
}

function regenerateSlug() {
  form.slug = slugifyTitle(form.title)
  slugTouched.value = !isNew.value
}

function sameTagName(a: string, b: string) {
  return a.toLocaleLowerCase() === b.toLocaleLowerCase()
}

function addTag(raw: string) {
  tagError.value = ''
  const name = raw.trim().replace(/^#+/, '').trim()
  if (!name) return
  if (name.length > 50) {
    tagError.value = '单个标签不能超过 50 个字符'
    return
  }
  if (form.tags.some((tag) => sameTagName(tag, name))) {
    tagInput.value = ''
    return
  }
  if (form.tags.length >= 20) {
    tagError.value = '一篇文章最多添加 20 个标签'
    return
  }
  form.tags.push(name)
  tagInput.value = ''
}

function removeTag(name: string) {
  const index = form.tags.indexOf(name)
  if (index !== -1) form.tags.splice(index, 1)
  tagError.value = ''
}

function commitTagOnBlur() {
  if (tagInput.value.trim()) addTag(tagInput.value)
}

function onTagKeydown(event: KeyboardEvent) {
  if (event.isComposing) return
  if (event.key === 'Enter' || event.key === ',' || event.key === '，') {
    event.preventDefault()
    addTag(tagInput.value)
    return
  }
  if (event.key === 'Backspace' && tagInput.value === '' && form.tags.length > 0) {
    form.tags.pop()
    tagError.value = ''
  }
}

async function loadTags() {
  try {
    availableTags.value = await getTagList()
  } catch {
    // 标签建议只是辅助功能，加载失败不影响写作和手动输入标签
  }
}

function applyPost(post: AdminPost) {
  form.title = post.title
  form.slug = post.slug
  form.summary = post.summary ?? ''
  form.content = post.content
  form.status = post.status === 1 ? 1 : 0
  form.tags = post.tags.map((tag) => tag.name)
  createdAt.value = post.createdAt
  updatedAt.value = post.updatedAt
  publishedAt.value = post.publishedAt
  viewCount.value = post.viewCount
  lastSavedPost.value = post
  slugTouched.value = true
  baseline.value = serializeForm()
}

function redirectToLogin() {
  clearAdminSession()
  return router.replace({ name: 'adminLogin', query: { redirect: route.fullPath } })
}

async function initialize() {
  loadError.value = ''
  actionError.value = ''

  if (isNew.value) {
    loading.value = false
    baseline.value = serializeForm()
    await loadTags()
    return
  }

  loading.value = true
  try {
    const post = await getAdminPost(String(route.params.id))
    applyPost(post)
    if (route.query.saved === 'published') notice.value = '文章已发布，读者现在可以看到它了。'
    else if (route.query.saved === 'draft') notice.value = '草稿已保存。'
    void loadTags()
  } catch (e) {
    if (isUnauthorizedError(e)) {
      await redirectToLogin()
      return
    }
    loadError.value = getApiErrorMessage(e, '文章加载失败')
  } finally {
    loading.value = false
  }
}

function applyTool(tool: MarkdownTool) {
  const el = contentTextarea.value
  if (!el) return

  const value = form.content
  const start = el.selectionStart
  const end = el.selectionEnd

  if (tool.linePrefix) {
    const lineStart = value.lastIndexOf('\n', start - 1) + 1
    let lineEnd = value.indexOf('\n', end)
    if (lineEnd === -1) lineEnd = value.length
    const block = value.slice(lineStart, lineEnd)
    const newBlock = block
      .split('\n')
      .map((line) => `${tool.prefix}${line}`)
      .join('\n')
    form.content = value.slice(0, lineStart) + newBlock + value.slice(lineEnd)
    const added = newBlock.length - block.length
    nextTick(() => {
      el.focus()
      if (start === end) {
        const caret = lineStart + newBlock.length
        el.setSelectionRange(caret, caret)
      } else {
        el.setSelectionRange(start + tool.prefix.length, end + added)
      }
    })
    return
  }

  const selected = value.slice(start, end)
  const inner = selected || tool.placeholder
  const inserted = `${tool.prefix}${inner}${tool.suffix}`
  form.content = value.slice(0, start) + inserted + value.slice(end)
  const selectionStart = start + tool.prefix.length
  nextTick(() => {
    el.focus()
    el.setSelectionRange(selectionStart, selectionStart + inner.length)
  })
}

function onContentKeydown(event: KeyboardEvent) {
  if (
    event.key === 'Tab' &&
    !event.shiftKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey
  ) {
    event.preventDefault()
    const el = contentTextarea.value
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    form.content = `${form.content.slice(0, start)}  ${form.content.slice(end)}`
    nextTick(() => {
      el.focus()
      el.setSelectionRange(start + 2, start + 2)
    })
  }
}

function onWindowKeydown(event: KeyboardEvent) {
  if (
    (event.ctrlKey || event.metaKey) &&
    !event.shiftKey &&
    !event.altKey &&
    event.key.toLowerCase() === 's'
  ) {
    if (loading.value || loadError.value) return
    event.preventDefault()
    if (!saving.value) void save(form.status)
  }
}

async function save(targetStatus: EditableStatus) {
  if (saving.value || loading.value) return
  actionError.value = ''
  notice.value = ''
  tagError.value = ''

  if (!form.title.trim()) {
    actionError.value = '请填写文章标题'
    titleInput.value?.focus()
    return
  }
  if (!form.slug.trim()) {
    actionError.value = '请填写文章 slug'
    slugInput.value?.focus()
    return
  }
  if (targetStatus === 1 && !form.content.trim()) {
    actionError.value = '发布前请填写正文'
    mobilePane.value = 'edit'
    contentTextarea.value?.focus()
    return
  }

  const wasPublished = form.status === 1
  const wasNew = isNew.value
  const payload: AdminPostPayload = {
    title: form.title.trim(),
    slug: form.slug.trim(),
    summary: form.summary.trim() || null,
    content: form.content,
    status: targetStatus,
    tags: [...form.tags],
  }

  saving.value = true
  savingTarget.value = targetStatus
  try {
    const saved = wasNew
      ? await createAdminPost(payload)
      : await updateAdminPost(String(route.params.id), payload)

    applyPost(saved)

    if (wasNew) {
      adminHasUnsavedChanges.value = false
      await router.replace({
        name: 'adminPostEdit',
        params: { id: saved.id },
        query: { saved: targetStatus === 1 ? 'published' : 'draft' },
      })
      return
    }

    if (targetStatus === 1) {
      notice.value = wasPublished ? '修改已保存，线上文章已更新。' : '文章已发布，读者现在可以看到它了。'
    } else {
      notice.value = wasPublished ? '已撤回为草稿，读者将无法访问这篇文章。' : '草稿已保存。'
    }
    void loadTags()
  } catch (e) {
    if (isUnauthorizedError(e)) {
      await redirectToLogin()
      return
    }
    actionError.value = getApiErrorMessage(e, '保存失败，请稍后重试')
  } finally {
    saving.value = false
    savingTarget.value = null
  }
}

function primaryAction() {
  void save(1)
}

function secondaryAction() {
  if (form.status === 1) {
    const confirmed = window.confirm('转为草稿后，读者将无法访问这篇文章。确定要撤回吗？')
    if (!confirmed) return
  }
  void save(0)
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

function postLink(slug: string) {
  return `/posts/${encodeURIComponent(slug)}`
}

function onBeforeUnload(event: BeforeUnloadEvent) {
  if (!isDirty.value) return
  event.preventDefault()
  event.returnValue = ''
}

onBeforeRouteLeave(() => {
  if (!isDirty.value) return true
  // 退出登录时 AdminLayout 已经确认过一次，这里不再重复弹窗
  if (!adminHasUnsavedChanges.value) return true
  return window.confirm('当前页面有尚未保存的修改，确定要离开吗？')
})

onMounted(() => {
  window.addEventListener('beforeunload', onBeforeUnload)
  window.addEventListener('keydown', onWindowKeydown)
  void initialize()
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', onBeforeUnload)
  window.removeEventListener('keydown', onWindowKeydown)
  adminHasUnsavedChanges.value = false
})
</script>

<style scoped>
.editor-page {
  max-width: 1320px;
  margin: 0 auto;
}

.editor-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 18px;
}

.head-main {
  min-width: 0;
}

.back-link {
  display: inline-block;
  margin-bottom: 9px;
  color: var(--admin-muted);
  font-size: 13px;
  text-decoration: none;
  transition: color 0.16s ease;
}

.back-link:hover {
  color: var(--color-primary);
}

.title-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

h1 {
  margin: 0;
  font-size: clamp(24px, 2.4vw, 30px);
  font-weight: 700;
  letter-spacing: -0.02em;
}

.submeta {
  margin: 7px 0 0;
  color: var(--admin-muted);
  font-size: 12px;
  line-height: 1.6;
}

.head-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.adm-alert {
  margin-bottom: 16px;
}

.state-panel {
  padding: 48px 20px;
  color: var(--admin-muted);
  font-size: 14px;
  text-align: center;
}

.state-panel p {
  margin: 0 0 14px;
}

.error-panel {
  color: var(--admin-danger);
}

.state-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
}

.meta-panel {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 22px 24px;
  margin-bottom: 18px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.field label {
  color: var(--text-color);
  font-size: 13px;
  font-weight: 600;
}

.label-hint {
  color: var(--admin-muted);
  font-size: 12px;
  font-weight: 400;
}

.title-input {
  padding: 12px 14px;
  border-color: transparent;
  background: var(--admin-soft);
  font-size: 21px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.title-input:hover {
  border-color: var(--admin-border);
}

.title-input:focus {
  background: var(--bg-color);
}

.meta-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 20px;
}

.slug-row {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.slug-prefix {
  flex-shrink: 0;
  color: var(--admin-muted);
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 13px;
}

.slug-input {
  flex: 1;
  min-width: 0;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 13px;
}

.field-hint {
  margin: 0;
  color: var(--admin-muted);
  font-size: 12px;
  line-height: 1.6;
}

.field-error {
  margin: 0;
  color: var(--admin-danger);
  font-size: 12px;
}

.field-foot {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  color: var(--admin-muted);
  font-size: 12px;
}

.summary-input {
  min-height: 62px;
  resize: vertical;
  line-height: 1.65;
}

.tag-editor {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-height: 41px;
  box-sizing: border-box;
  padding: 5px 7px;
  border: 1px solid var(--admin-border);
  border-radius: 10px;
  background: var(--bg-color);
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.tag-editor:focus-within {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 20%, transparent);
}

.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 4px 2px 8px;
  border-radius: 7px;
  background: color-mix(in srgb, var(--color-primary) 15%, transparent);
  color: var(--text-color);
  font-size: 12px;
  line-height: 1.6;
}

.tag-remove {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--admin-muted);
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
}

.tag-remove:hover:not(:disabled) {
  background: var(--admin-hover);
  color: var(--text-color);
}

.tag-input {
  flex: 1;
  min-width: 130px;
  padding: 3px 2px;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  line-height: 1.6;
}

.tag-input::placeholder {
  color: var(--admin-muted);
}

.tag-suggestions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin-top: 1px;
}

.suggestion-label {
  margin-right: 2px;
  color: var(--admin-muted);
  font-size: 12px;
}

.suggestion-chip {
  padding: 1px 8px;
  border: 1px solid var(--admin-border);
  border-radius: 999px;
  background: transparent;
  color: var(--admin-muted);
  font-size: 12px;
  line-height: 1.65;
  cursor: pointer;
  transition: color 0.16s ease, border-color 0.16s ease, background-color 0.16s ease;
}

.suggestion-chip:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--color-primary) 55%, transparent);
  background: color-mix(in srgb, var(--color-primary) 10%, transparent);
  color: var(--text-color);
}

.workspace-card {
  overflow: hidden;
}

.workspace-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--admin-border);
}

.mobile-pane-tabs {
  display: none;
  gap: 2px;
  padding: 3px;
  border-radius: 9px;
  background: var(--admin-soft);
}

.mobile-pane-tabs button {
  padding: 5px 15px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--admin-muted);
  font-size: 13px;
  cursor: pointer;
}

.mobile-pane-tabs button.active {
  background: var(--bg-color);
  color: var(--text-color);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.markdown-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
}

.tool-button {
  padding: 5px 8px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--admin-muted);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  cursor: pointer;
  transition: color 0.16s ease, background-color 0.16s ease;
}

.tool-button:hover:not(:disabled) {
  background: var(--admin-soft);
  color: var(--text-color);
}

.shortcut-hint {
  margin-left: auto;
  color: var(--admin-muted);
  font-size: 12px;
}

.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  height: clamp(480px, 66vh, 780px);
}

.editor-pane,
.preview-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.preview-pane {
  border-left: 1px solid var(--admin-border);
  background: color-mix(in srgb, var(--admin-soft) 45%, var(--bg-color));
}

.pane-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-shrink: 0;
  padding: 9px 18px;
  border-bottom: 1px solid var(--admin-border);
  color: var(--admin-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
}

.pane-hint {
  font-size: 11px;
  font-weight: 400;
  letter-spacing: 0;
}

.content-input {
  flex: 1;
  width: 100%;
  min-height: 0;
  box-sizing: border-box;
  padding: 18px 20px;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  color: var(--text-color);
  font-family: ui-monospace, SFMono-Regular, Consolas, 'Noto Sans Mono CJK SC', monospace;
  font-size: 14px;
  line-height: 1.75;
  tab-size: 2;
}

.content-input::placeholder {
  color: var(--admin-muted);
  opacity: 0.8;
}

.preview-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 6px 22px 32px;
}

@media (max-width: 1000px) {
  .workspace {
    grid-template-columns: minmax(0, 1fr);
    height: auto;
  }

  .workspace .editor-pane,
  .workspace .preview-pane {
    height: min(68vh, 720px);
    min-height: 400px;
  }

  .preview-pane {
    border-left: none;
  }

  .workspace.show-preview .editor-pane {
    display: none;
  }

  .workspace.show-edit .preview-pane {
    display: none;
  }

  .mobile-pane-tabs {
    display: inline-flex;
  }
}

@media (max-width: 820px) {
  .meta-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .meta-panel {
    padding: 18px 16px;
  }

  .title-input {
    font-size: 18px;
  }

  .shortcut-hint {
    display: none;
  }

  .head-actions {
    width: 100%;
  }

  .head-actions .adm-btn {
    flex: 1;
  }
}
</style>
