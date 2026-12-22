# 管理后台使用说明（第一版）

第一版在 **main** 分支上增加了浏览器管理后台：登录后可以直接写 Markdown、实时预览、保存草稿、发布、修改、撤回和删除文章，并管理文章标签。**不需要云数据库，不需要手工写 SQL，也不需要重新构建或重启服务**；点发布后前台刷新即可看到。

本版**不包含图片上传**。图片仍可在正文里用 Markdown 外链引用：

```md
![图片说明](https://example.com/image.png)
```

## 一、上线前的一次性配置

### 1. 生成管理员密码哈希

在项目根目录执行（需要本机有 Node.js）：

```bash
npm --prefix blog_backend run hash-password -- "换成你的强密码"
```

命令会输出一行：

```text
ADMIN_PASSWORD_HASH=scrypt:16384:8:1:...
```

密码不会保存在任何文件里，只保存这个不可逆的 scrypt 哈希。请使用至少 12 位、没有在别处用过的密码。

### 2. 填写服务器上的 `.env`

在部署时 `docker-compose.yml` 同目录的 `.env` 里补上：

```dotenv
ADMIN_USERNAME=assaka
ADMIN_PASSWORD_HASH=scrypt:16384:8:1:...（粘贴上一步生成的完整内容）
ADMIN_SESSION_HOURS=168
```

- `ADMIN_USERNAME` 可以自己定，不是必须叫 assaka。
- `ADMIN_SESSION_HOURS` 是登录有效小时数，默认 168（7 天），可省略；最大 720。
- `.env` 已在 `.gitignore` 里，**不要提交到 Git**；服务器上建议 `chmod 600 .env`。
- 如果缺少 `ADMIN_USERNAME` 或 `ADMIN_PASSWORD_HASH`，`docker compose` 会直接报错拒绝启动，避免后台裸奔上线。

> 本地开发时，把同样三行加到 `blog_backend/.env`（本地后端读取这个文件），再运行 `npm run start:dev`。

### 3. 重新构建并启动

按你平时部署的方式重建后端和前端镜像即可，例如使用生产配置时：

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build backend frontend
```

如果平时只用默认 compose：

```bash
docker compose up -d --build backend frontend
```

本次没有改数据库表结构，**不需要迁移数据库，也不会动现有文章**。只需保证 `NODE_ENV=production`（compose 已配置），登录 Cookie 才会带上 `Secure` 属性——因此后台需要通过 HTTPS 访问。

## 二、日常发布

1. 打开 `https://你的域名/admin`，未登录会自动跳到登录页。
2. 点 **写新文章**。
3. 填写标题、slug、摘要（可选）、标签，在左侧用 Markdown 写正文，右侧实时预览排版。
   - slug 在新文章里会根据标题自动生成，也可以手改；只允许文字、数字和连字符。
   - 标签可以回车或逗号确认，也可以点下方已有标签快速添加。
   - 工具栏提供标题、加粗、斜体、行内代码、代码块、引用、列表、链接。
4. 点 **保存草稿**：只保存到后台，前台看不到；随时可以回来继续编辑。
5. 点 **发布文章**：立即出现在前台首页、归档、标签页，**无需部署、无需重启容器**。
6. 已发布的文章可以继续编辑并点 **保存修改**；也可以点 **转为草稿** 撤回。
7. 列表页支持按状态筛选、搜索标题/slug/摘要、分页；删除前会二次确认，删除不可恢复。

其他行为：

- 编辑页有未保存内容时，关闭标签页或离开页面会提示；`Ctrl / ⌘ + S` 可保存（已发布文章会直接更新线上内容）。
- 文章标题、正文（发布时）、slug 由后端再次校验；slug 不能与别的文章重复。
- 标签在保存文章时自动复用已有标签或新建，新标签的 slug 自动生成；带 `post_tags` 的关联在同一个数据库事务内完成。
- 登录会话保存在后端内存里：**重启后端后需要重新登录**；默认 7 天过期。同一 IP 连续输错 5 次密码会锁 15 分钟。
- 管理接口都在 `/api/admin/*` 下，除了登录、退出和登录态检查，其余都要求有效会话；Cookie 为 `HttpOnly + SameSite=Lax + Secure`，写操作还会校验请求来源。

## 三、启用的接口（供排查/后续扩展）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/admin/auth/login` | 登录，成功后下发会话 Cookie |
| POST | `/api/admin/auth/logout` | 退出登录并清除 Cookie |
| GET | `/api/admin/auth/me` | 获取当前登录用户 |
| GET | `/api/admin/posts` | 文章列表（含草稿），支持 `page`、`pageSize`、`status=draft\|published`、`q` |
| GET | `/api/admin/posts/:id` | 文章详情（含正文、标签） |
| POST | `/api/admin/posts` | 新建文章或草稿 |
| PUT | `/api/admin/posts/:id` | 更新文章、发布、撤回 |
| DELETE | `/api/admin/posts/:id` | 删除文章（关联表级联删除） |

文章提交格式：

```json
{
  "title": "文章标题",
  "slug": "hello-world",
  "summary": "可选摘要",
  "content": "Markdown 正文",
  "status": 0,
  "tags": ["Vue", "NestJS"]
}
```

`status`：`0` = 草稿，`1` = 已发布。首次发布时后端自动写入 `published_at`，之后编辑不会覆盖原来的发布时间；转为草稿也不会清空它。

## 四、安全与运维提醒

- **不要**在路由器/防火墙/安全组里放行 3306。MySQL 继续只留在 Docker 内网，后台通过 NestJS 接口访问它，和云数据库无关。
- 上线后先确认：直接访问 `http://你的域名/admin` 是否跳转到 HTTPS；忘记密码时只需用上面的命令生成新哈希、替换 `.env` 里那一行并重建 backend 容器，旧会话会随重启失效。
- 发布前数据仍然要备份。当前版本没有自动备份脚本，可以先用：

  ```bash
  docker exec assaka-mysql sh -c 'exec mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers assaka_blog' > backup-$(date +%F).sql
  ```

  `seed.sql` 以后只当演示数据，不要再作为发布入口；`docker compose down -v` 依然会删除整个数据库卷。
- 第一版暂不支持图片上传、定时发布、修订历史/草稿自动保存、多管理员账号。
