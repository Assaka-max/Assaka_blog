import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { parseAdminPostPayload } from './admin-post.validation.js';

const base = {
  title: '  一篇文章  ',
  slug: '  Hello-World  ',
  summary: '  摘要  ',
  content: '# 正文',
  status: 1,
  tags: ['Vue', '#NestJS', 'vue', '  '],
};

describe('parseAdminPostPayload', () => {
  it('normalizes title, slug, summary and tags', () => {
    const parsed = parseAdminPostPayload(base);
    expect(parsed).toEqual({
      title: '一篇文章',
      slug: 'hello-world',
      summary: '摘要',
      content: '# 正文',
      status: 1,
      tags: ['Vue', 'NestJS'],
    });
  });

  it('allows an empty body for a draft but rejects publishing it', () => {
    const draft = parseAdminPostPayload({ ...base, content: '', status: 0 });
    expect(draft.content).toBe('');
    expect(draft.status).toBe(0);

    expect(() => parseAdminPostPayload({ ...base, content: '   ', status: 1 })).toThrow(
      BadRequestException,
    );
  });

  it('defaults to draft and accepts Chinese slugs', () => {
    const parsed = parseAdminPostPayload({
      title: '标题',
      slug: '我的第一篇文章',
      content: '',
      tags: [],
    });
    expect(parsed.status).toBe(0);
    expect(parsed.slug).toBe('我的第一篇文章');
    expect(parsed.summary).toBeNull();
  });

  it.each(['hello world', '../etc/passwd', 'a/b', '-leading', 'trailing-', ''])(
    'rejects invalid slug %j',
    (slug) => {
      expect(() => parseAdminPostPayload({ ...base, slug })).toThrow(BadRequestException);
    },
  );

  it('rejects titles that are missing or too long', () => {
    expect(() => parseAdminPostPayload({ ...base, title: '   ' })).toThrow(BadRequestException);
    expect(() => parseAdminPostPayload({ ...base, title: '标'.repeat(256) })).toThrow(
      BadRequestException,
    );
  });

  it('rejects invalid status values, oversized summaries and too many tags', () => {
    expect(() => parseAdminPostPayload({ ...base, status: 2 })).toThrow(BadRequestException);
    expect(() => parseAdminPostPayload({ ...base, summary: 'a'.repeat(501) })).toThrow(
      BadRequestException,
    );
    const tags = Array.from({ length: 21 }, (_, index) => `tag-${index}`);
    expect(() => parseAdminPostPayload({ ...base, tags })).toThrow(BadRequestException);
  });

  it('rejects non-object payloads', () => {
    expect(() => parseAdminPostPayload(null)).toThrow(BadRequestException);
    expect(() => parseAdminPostPayload('text')).toThrow(BadRequestException);
    expect(() => parseAdminPostPayload([])).toThrow(BadRequestException);
  });
});
