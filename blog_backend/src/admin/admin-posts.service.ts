import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Like, Repository, type FindOptionsWhere } from 'typeorm';
import { Post } from '../posts/post.entity.js';
import { Tag } from '../tags/tag.entity.js';
import { parseAdminPostPayload } from './admin-post.validation.js';

interface AdminPostListQuery {
  page?: unknown;
  pageSize?: unknown;
  status?: unknown;
  q?: unknown;
}

const MAX_TAG_SLUG_LENGTH = 50;

@Injectable()
export class AdminPostsService {
  constructor(
    @InjectRepository(Post)
    private readonly postRepo: Repository<Post>,
    private readonly dataSource: DataSource,
  ) {}

  async list(query: AdminPostListQuery) {
    const page = this.toPageNumber(query.page, 1);
    const pageSize = Math.min(50, this.toPageNumber(query.pageSize, 20));
    const statusFilter = query.status === 'draft' ? 0 : query.status === 'published' ? 1 : undefined;
    const q = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '';

    const base: FindOptionsWhere<Post> = {};
    if (statusFilter !== undefined) base.status = statusFilter;

    let where: FindOptionsWhere<Post> | FindOptionsWhere<Post>[] = base;
    if (q) {
      const pattern = `%${q}%`;
      where = [
        { ...base, title: Like(pattern) },
        { ...base, slug: Like(pattern) },
        { ...base, summary: Like(pattern) },
      ];
    }

    const [posts, total] = await this.postRepo.findAndCount({
      select: {
        id: true,
        title: true,
        slug: true,
        summary: true,
        status: true,
        viewCount: true,
        publishedAt: true,
        createdAt: true,
        updatedAt: true,
        tags: { id: true, name: true, slug: true },
      },
      where,
      relations: { tags: true },
      order: { updatedAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return {
      list: posts.map((post) => ({
        id: Number(post.id),
        title: post.title,
        slug: post.slug,
        summary: post.summary,
        status: post.status,
        viewCount: post.viewCount,
        publishedAt: post.publishedAt,
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
        tags: post.tags.map((tag) => ({ id: Number(tag.id), name: tag.name, slug: tag.slug })),
      })),
      total,
      page,
      pageSize,
    };
  }

  async get(idParam: string) {
    const post = await this.postRepo.findOne({
      where: { id: this.parseId(idParam) },
      relations: { tags: true },
    });
    if (!post) throw new NotFoundException('文章不存在');
    return this.presentPost(post);
  }

  async create(body: unknown) {
    const payload = parseAdminPostPayload(body);

    try {
      const saved = await this.dataSource.transaction(async (manager) => {
        await this.ensureSlugAvailable(manager, payload.slug);
        const tags = await this.resolveTags(manager, payload.tags);
        const post = manager.create(Post, {
          title: payload.title,
          slug: payload.slug,
          summary: payload.summary,
          content: payload.content,
          status: payload.status,
          publishedAt: payload.status === 1 ? new Date() : null,
          tags,
        });
        const result = await manager.save(post);
        return this.findWithTags(manager, Number(result.id));
      });
      return this.presentPost(saved);
    } catch (error) {
      if (this.isDuplicateSlugError(error)) {
        throw new ConflictException('slug 已被其他文章使用，请换一个');
      }
      throw error;
    }
  }

  async update(idParam: string, body: unknown) {
    const id = this.parseId(idParam);
    const payload = parseAdminPostPayload(body);

    try {
      const saved = await this.dataSource.transaction(async (manager) => {
        const post = await manager.findOne(Post, { where: { id }, relations: { tags: true } });
        if (!post) throw new NotFoundException('文章不存在');

        await this.ensureSlugAvailable(manager, payload.slug, id);
        const tags = await this.resolveTags(manager, payload.tags);

        post.title = payload.title;
        post.slug = payload.slug;
        post.summary = payload.summary;
        post.content = payload.content;
        post.status = payload.status;
        // 首次发布时记录发布时间；编辑已发布文章或重新发布时不覆盖原时间。
        if (payload.status === 1 && !post.publishedAt) post.publishedAt = new Date();
        post.tags = tags;

        await manager.save(post);
        return this.findWithTags(manager, id);
      });
      return this.presentPost(saved);
    } catch (error) {
      if (this.isDuplicateSlugError(error)) {
        throw new ConflictException('slug 已被其他文章使用，请换一个');
      }
      throw error;
    }
  }

  async remove(idParam: string) {
    const id = this.parseId(idParam);
    const post = await this.postRepo.findOne({ where: { id } });
    if (!post) throw new NotFoundException('文章不存在');
    await this.postRepo.remove(post);
    return { id };
  }

  private async findWithTags(manager: EntityManager, id: number): Promise<Post> {
    const post = await manager.findOne(Post, { where: { id }, relations: { tags: true } });
    if (!post) throw new NotFoundException('文章不存在');
    return post;
  }

  private presentPost(post: Post) {
    return {
      id: Number(post.id),
      title: post.title,
      slug: post.slug,
      summary: post.summary,
      content: post.content,
      status: post.status,
      viewCount: post.viewCount,
      publishedAt: post.publishedAt,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      tags: post.tags.map((tag) => ({ id: Number(tag.id), name: tag.name, slug: tag.slug })),
    };
  }

  private parseId(value: string): number {
    if (!/^\d+$/.test(value)) throw new BadRequestException('文章 ID 不正确');
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0) throw new BadRequestException('文章 ID 不正确');
    return id;
  }

  private toPageNumber(value: unknown, fallback: number): number {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 1) return fallback;
    return Math.floor(parsed);
  }

  private async ensureSlugAvailable(manager: EntityManager, slug: string, excludeId?: number) {
    const existing = await manager.findOne(Post, { where: { slug }, select: { id: true } });
    if (existing && Number(existing.id) !== excludeId) {
      throw new ConflictException('slug 已被其他文章使用，请换一个');
    }
  }

  private async resolveTags(manager: EntityManager, names: string[]): Promise<Tag[]> {
    const tags: Tag[] = [];
    for (const name of names) {
      let tag = await manager.findOne(Tag, { where: { name } });
      if (!tag) {
        const slug = await this.nextAvailableTagSlug(manager, name);
        tag = manager.create(Tag, { name, slug });
        try {
          tag = await manager.save(tag);
        } catch (error) {
          if (!this.isDuplicateError(error)) throw error;
          // 并发创建了同名标签时复用已存在的那条。
          const existing = await manager.findOne(Tag, { where: { name } });
          if (!existing) throw error;
          tag = existing;
        }
      }
      tags.push(tag);
    }
    return tags;
  }

  private async nextAvailableTagSlug(manager: EntityManager, name: string): Promise<string> {
    const normalized = name
      .normalize('NFKC')
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^\p{L}\p{N}_-]+/gu, '')
      .replace(/-+/g, '-')
      .replace(/^[-_]+|[-_]+$/g, '');
    const base = [...normalized].slice(0, MAX_TAG_SLUG_LENGTH - 4).join('') || 'tag';

    let candidate = base;
    let suffix = 2;
    while (await manager.existsBy(Tag, { slug: candidate })) {
      const tail = `-${suffix}`;
      const prefix = [...base].slice(0, MAX_TAG_SLUG_LENGTH - tail.length).join('').replace(/-+$/g, '');
      candidate = `${prefix}${tail}`;
      suffix += 1;
      if (suffix > 9999) throw new ConflictException('无法为标签生成唯一的 slug');
    }
    return candidate;
  }

  private isDuplicateError(error: unknown): boolean {
    const candidate = error as { code?: string; errno?: number; driverError?: { code?: string; errno?: number } };
    return (
      candidate?.code === 'ER_DUP_ENTRY' ||
      candidate?.errno === 1062 ||
      candidate?.driverError?.code === 'ER_DUP_ENTRY' ||
      candidate?.driverError?.errno === 1062
    );
  }

  private isDuplicateSlugError(error: unknown): boolean {
    if (!this.isDuplicateError(error)) return false;
    const message = error instanceof Error ? error.message : '';
    const driverMessage = (error as { driverError?: { message?: string } })?.driverError?.message ?? '';
    const combined = `${message} ${driverMessage}`;
    // 只有 posts 表的 slug 唯一键冲突才提示 slug；标签冲突已在 resolveTags 内处理。
    return combined.includes('uk_slug') || combined.includes('slug');
  }
}
