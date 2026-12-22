<template>
  <div class="markdown-preview">
    <p v-if="!hasContent" class="preview-empty">在左侧输入 Markdown，这里会实时显示排版效果。</p>
    <div v-else class="markdown-body" v-html="html"></div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { renderMarkdown } from '@/utils/markdown'

const props = defineProps<{ content: string }>()

const rendered = computed(() => renderMarkdown(props.content))
const html = computed(() => rendered.value.html)
const hasContent = computed(() => props.content.trim().length > 0)
</script>

<style scoped>
/* 与 PostView.vue 的正文排版保持一致，确保后台预览接近前台实际效果 */
.markdown-preview {
  min-width: 0;
  color: var(--text-color);
  font-size: var(--font-size-base);
  line-height: 1.8;
  word-break: break-word;
}

.preview-empty {
  margin: 0;
  padding: 48px 16px;
  border: 1px dashed var(--admin-border, var(--border-color));
  border-radius: 12px;
  color: var(--admin-muted, var(--text-color-secondary));
  font-size: 14px;
  text-align: center;
}

.markdown-body :deep(h1),
.markdown-body :deep(h2),
.markdown-body :deep(h3) {
  scroll-margin-top: 80px;
  line-height: 1.35;
}

.markdown-body :deep(h1) {
  margin: 0.4em 0 0.6em;
  font-size: 1.7em;
}

.markdown-body :deep(h2) {
  margin: 1.5em 0 0.55em;
  padding-bottom: 0.25em;
  border-bottom: 1px solid var(--border-color-secondary);
  font-size: 1.35em;
}

.markdown-body :deep(h3) {
  margin: 1.3em 0 0.5em;
  font-size: 1.15em;
}

.markdown-body :deep(p) {
  margin: 0.8em 0;
}

.markdown-body :deep(a) {
  color: var(--color-primary);
}

.markdown-body :deep(img) {
  max-width: 100%;
  border-radius: 8px;
}

.markdown-body :deep(pre) {
  padding: 12px 16px;
  border-radius: 10px;
  overflow-x: auto;
}

.markdown-body :deep(pre code) {
  padding: 0;
  background: transparent;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 0.9em;
}

.markdown-body :deep(:not(pre) > code) {
  padding: 0.15em 0.4em;
  border-radius: 4px;
  background-color: var(--bg-color-secondary);
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 0.9em;
}

.markdown-body :deep(blockquote) {
  margin: 1em 0;
  padding: 2px 14px;
  border-left: 3px solid var(--color-primary);
  color: var(--admin-muted, var(--text-color-secondary));
  background: var(--admin-soft, transparent);
}

.markdown-body :deep(ul),
.markdown-body :deep(ol) {
  padding-left: 1.5em;
}

.markdown-body :deep(table) {
  display: block;
  max-width: 100%;
  overflow-x: auto;
  border-collapse: collapse;
}

.markdown-body :deep(th),
.markdown-body :deep(td) {
  padding: 7px 12px;
  border: 1px solid var(--border-color-secondary);
  text-align: left;
  white-space: nowrap;
}

.markdown-body :deep(hr) {
  border: none;
  border-top: 1px solid var(--border-color-secondary);
  margin: 1.6em 0;
}
</style>
