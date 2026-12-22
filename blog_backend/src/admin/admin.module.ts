import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Post } from '../posts/post.entity.js';
import { Tag } from '../tags/tag.entity.js';
import { AdminAuthController } from './admin-auth.controller.js';
import { AdminAuthGuard } from './admin-auth.guard.js';
import { AdminAuthService } from './admin-auth.service.js';
import { AdminPostsController } from './admin-posts.controller.js';
import { AdminPostsService } from './admin-posts.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Post, Tag])],
  controllers: [AdminAuthController, AdminPostsController],
  providers: [AdminAuthService, AdminAuthGuard, AdminPostsService],
})
export class AdminModule {}
