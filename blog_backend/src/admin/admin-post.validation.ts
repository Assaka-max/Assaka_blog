import { BadRequestException } from '@nestjs/common';

export interface AdminPostPayload {
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  status: 0 | 1;
  tags: string[];
}

const SLUG_PATTERN = /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u;
const MAX_TITLE_LENGTH = 255;
const MAX_SLUG_LENGTH = 200;
const MAX_SUMMARY_LENGTH = 500;
const MAX_CONTENT_LENGTH = 2_000_000;
const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 50;

/**
 * 校验并规范化后台提交的文章数据。
 * 发布（status=1）时要求正文非空；草稿允许正文为空。
 */
export function parseAdminPostPayload(body: unknown): AdminPostPayload {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('请求数据格式不正确');
  }
  const input = body as Record<string, unknown>;

  if (typeof input.title !== 'string') throw new BadRequestException('请填写文章标题');
  const title = input.title.trim();
  if (!title) throw new BadRequestException('请填写文章标题');
  if (title.length > MAX_TITLE_LENGTH) {
    throw new BadRequestException(`标题不能超过 ${MAX_TITLE_LENGTH} 个字符`);
  }

  if (typeof input.slug !== 'string') throw new BadRequestException('请填写文章 slug');
  const slug = input.slug.trim().normalize('NFKC').toLowerCase();
  if (!slug) throw new BadRequestException('请填写文章 slug');
  if (slug.length > MAX_SLUG_LENGTH) {
    throw new BadRequestException(`slug 不能超过 ${MAX_SLUG_LENGTH} 个字符`);
  }
  if (!SLUG_PATTERN.test(slug)) {
    throw new BadRequestException('slug 只能包含文字、数字和连字符（-），且不能以连字符开头或结尾');
  }

  let summary: string | null = null;
  if (input.summary !== undefined && input.summary !== null) {
    if (typeof input.summary !== 'string') throw new BadRequestException('摘要格式不正确');
    const trimmedSummary = input.summary.trim();
    if (trimmedSummary.length > MAX_SUMMARY_LENGTH) {
      throw new BadRequestException(`摘要不能超过 ${MAX_SUMMARY_LENGTH} 个字符`);
    }
    summary = trimmedSummary || null;
  }

  if (typeof input.content !== 'string') throw new BadRequestException('正文格式不正确');
  const content = input.content;
  if (content.length > MAX_CONTENT_LENGTH) {
    throw new BadRequestException('正文过长（最多 200 万个字符）');
  }

  const status = input.status === undefined ? 0 : input.status;
  if (status !== 0 && status !== 1) throw new BadRequestException('文章状态不正确');
  if (status === 1 && content.trim().length === 0) {
    throw new BadRequestException('发布前请填写正文');
  }

  const tags: string[] = [];
  if (input.tags !== undefined) {
    if (!Array.isArray(input.tags)) throw new BadRequestException('标签格式不正确');
    const seen = new Set<string>();
    for (const rawTag of input.tags) {
      if (typeof rawTag !== 'string') throw new BadRequestException('标签格式不正确');
      const name = rawTag.trim().replace(/^#+/, '').trim();
      if (!name) continue;
      if (name.length > MAX_TAG_LENGTH) {
        throw new BadRequestException(`单个标签不能超过 ${MAX_TAG_LENGTH} 个字符`);
      }
      const key = name.toLocaleLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      tags.push(name);
    }
  }
  if (tags.length > MAX_TAGS) throw new BadRequestException(`一篇文章最多添加 ${MAX_TAGS} 个标签`);

  return { title, slug, summary, content, status, tags };
}
