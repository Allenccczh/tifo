# 踢否 V1.0 技术设计文档

> **⚠️ 历史文档** — 本文档描述的是原生微信小程序架构（WeUI + MobX）。当前实现已迁移至 **Taro 4 + React + NutUI + Zustand + Webpack 5**。请参阅 [`docs/architecture.md`](../architecture.md) 了解当前架构。本文档保留作为产品需求和数据库设计的参考。

**版本**: V1.0 MVP
**最后更新**: 2026-03-09
**配套文档**: `docs/prd/requirements-refined.md` (PRD), `docs/schema/*.json` (数据库 Schema)

---

## 1. 技术选型

### 1.1 小程序端 (前端)

| 项目 | 选型 | 说明 |
|------|------|------|
| 框架 | 微信原生小程序 | 无跨端框架, 直接使用微信基础库 |
| 语言 | TypeScript | 全量 TS, 启用 strict 模式 |
| UI 组件库 | WeUI | 微信官方组件库, npm 安装 `weui-miniprogram` |
| npm 支持 | 是 | 微信开发者工具「构建 npm」, `miniprogram_npm/` |
| 状态管理 | MobX | `mobx-miniprogram` + `mobx-miniprogram-bindings` |
| 请求层 | 封装 `wx.request` | 统一拦截器, JWT token 注入, 错误处理 |
| IM SDK | 腾讯云 IM | `@tencentcloud/chat` 小程序 SDK |
| Canvas 绘图 | 小程序 Canvas 2D | 用于状态图生成 |

### 1.2 后端

| 项目 | 选型 | 说明 |
|------|------|------|
| 运行时 | Node.js 20 LTS | |
| 框架 | NestJS 10 | 模块化架构, 装饰器驱动 |
| ORM | Prisma | 类型安全, Schema 声明式, 自动迁移 |
| 数据库 | MySQL 8 | Docker 部署, charset utf8mb4 |
| 认证 | JWT | `@nestjs/jwt` + `@nestjs/passport`, 7 天有效期 |
| 文件上传 | 后端中转 | 小程序 `wx.uploadFile` -> NestJS Multer -> 本地/云存储 |
| API 风格 | RESTful | 统一前缀 `/api/v1` |
| 限流 | `@nestjs/throttler` | 100 req / 60s per IP |
| 部署 | Docker Compose | Node + MySQL 容器编排 |

> **为什么选 Prisma 而非 TypeORM**: Prisma 的 Schema 声明式定义与 `docs/schema/*.json` 的字段定义方式高度契合, 迁移管理 (`prisma migrate`) 比 TypeORM 的 `synchronize: true` 更安全可控, 且查询 API 类型推导更完整.

### 1.3 开发工具

| 工具 | 版本 | 用途 |
|------|------|------|
| 微信开发者工具 | 最新稳定版 | 小程序开发/调试/预览 |
| pnpm | 9+ | 包管理 |
| Docker / Docker Compose | 27+ | 本地 MySQL + 部署 |
| Prisma CLI | 6+ | 数据库迁移与 Client 生成 |

---

## 2. 项目结构

### 2.1 小程序端

```
miniprogram/
  app.ts                    # 入口, 全局生命周期
  app.json                  # 全局配置 (pages, tabBar, window)
  app.wxss                  # 全局样式
  sitemap.json
  project.config.json
  tsconfig.json
  package.json              # npm 依赖 (weui, mobx, im-sdk)

  typings/                  # 全局 TS 类型
    index.d.ts
    api.d.ts                # API 响应类型
    models.d.ts             # 业务实体类型

  utils/
    request.ts              # wx.request 封装 (拦截器, token, 错误处理)
    auth.ts                 # token 存取, 登录态判断
    validator.ts            # 表单校验工具
    canvas.ts               # Canvas 状态图绘制工具
    format.ts               # 日期/地区等格式化

  store/
    auth.ts                 # 登录态, 用户信息, user_type
    player.ts               # 球员档案数据
    team.ts                 # 球队档案数据
    im.ts                   # IM 连接状态, 会话列表, 未读数

  services/
    auth.service.ts         # 登录/注册 API
    player.service.ts       # 球员 CRUD API
    team.service.ts         # 球队 CRUD API
    file.service.ts         # 文件上传 API
    dict.service.ts         # 字典数据 API (位置/角色/赛事)
    card.service.ts         # 状态图模板 API
    admin.service.ts        # 管理员 API
    im.service.ts           # IM 初始化/登录

  pages/
    launch/index            # 启动页 - 身份选择 (求职端/企业端)
    login/index             # 手机号登录
    player/
      form/index            # 球员信息填写 (分步表单)
      result/index          # 球员提交结果页
      detail/index          # 球员详情页 (他人查看)
    team/
      form/index            # 球队信息填写
      result/index          # 球队提交结果页
      detail/index          # 球队详情页 (他人查看)
    home/index              # 首页 - 列表 + 筛选
    card/
      select/index          # 状态图风格选择
      preview/index         # 状态图预览 + 分享
    chat/
      list/index            # 会话列表
      room/index            # 聊天窗口
    profile/index           # 个人中心
    admin/
      list/index            # 管理员 - 数据列表
      review/index          # 管理员 - 审核详情

  components/
    filter-panel/           # 筛选面板 (通用)
    region-picker/          # 省市区街道选择器
    multi-picker/           # 多选选择器
    image-uploader/         # 图片上传组件
    career-editor/          # 生涯履历编辑器
    player-card/            # 球员列表卡片
    team-card/              # 球队列表卡片
    empty-state/            # 空状态占位
    chat-bubble/            # 聊天气泡
    navbar/                 # 自定义导航栏
```

### 2.2 后端

```
server/
  prisma/
    schema.prisma           # Prisma Schema (数据库定义)
    migrations/             # 迁移文件
    seed.ts                 # 种子数据

  src/
    main.ts                 # NestJS 启动入口
    app.module.ts           # 根模块

    common/
      decorators/
        current-user.decorator.ts   # @CurrentUser() 参数装饰器
        public.decorator.ts         # @Public() 跳过 JWT 验证
        roles.decorator.ts          # @Roles() 角色标记
      guards/
        jwt.guard.ts                # JWT 全局守卫
        roles.guard.ts              # 角色守卫
      interceptors/
        response.interceptor.ts     # 统一响应格式 { code, data, message }
      filters/
        http-exception.filter.ts    # 全局异常过滤
      pipes/
        validation.pipe.ts          # class-validator 全局管道
      types/
        paginated-result.type.ts    # 分页返回类型

    modules/
      auth/
        auth.module.ts
        auth.controller.ts          # POST /auth/login/wechat, POST /auth/login/phone
        auth.service.ts
        jwt.strategy.ts
        wechat.service.ts           # code2session 微信登录
        dto/
          wechat-login.dto.ts
          phone-login.dto.ts

      player/
        player.module.ts
        player.controller.ts        # CRUD /players
        player.service.ts
        dto/
          create-player.dto.ts
          update-player.dto.ts
          player-filter.dto.ts

      team/
        team.module.ts
        team.controller.ts          # CRUD /teams
        team.service.ts
        dto/
          create-team.dto.ts
          update-team.dto.ts
          team-filter.dto.ts

      file/
        file.module.ts
        file.controller.ts          # POST /files/upload
        file.service.ts             # Multer 处理 + 文件存储

      dict/
        dict.module.ts
        dict.controller.ts          # GET /dict/positions, /dict/tactical-roles, /dict/competitions
        dict.service.ts

      status-card/
        status-card.module.ts
        status-card.controller.ts   # GET /card-templates
        status-card.service.ts

      chat/
        chat.module.ts
        chat.controller.ts          # POST /chat/user-sig (生成 IM UserSig)
        chat.service.ts
        tim.service.ts              # 腾讯云 IM 服务端 API

      admin/
        admin.module.ts
        admin.controller.ts         # 审核/编辑接口
        admin.service.ts

  .env.example
  nest-cli.json
  tsconfig.json
  tsconfig.build.json
  package.json
  docker-compose.yml
```

---

## 3. 数据库设计

### 3.1 ER 关系图

```
user (1) ---- (1) player_profile       [user_id, OneToOne]
user (1) ---- (1) team_profile         [user_id, OneToOne]
player_profile (1) ---- (N) player_career              [player_id]
player_profile (N) ---- (N) position                   [player_position_relation]
player_profile (N) ---- (N) tactical_role              [player_tactical_role_relation]
user (N) ---- (N) role_category                        [user_role_relation]
user (1) ---- (N) file_record                          [user_id]
user (1) ---- (N) admin_permission                     [user_id]
user (1) ---- (N) audit_log                            [operator_id]
```

### 3.2 表清单

| 表名 | 类型 | Schema 文件 | 说明 |
|------|------|-------------|------|
| user | 核心 | `user.json` | 用户基础表 |
| player_profile | 核心 | `player_profile.json` | 球员档案 (30+ 字段) |
| team_profile | 核心 | `team_profile.json` | 球队档案 |
| player_career | 核心 | `player_career.json` | 球员生涯履历 (1:N) |
| position | 字典 | `position.json` | 场上位置 (11 条种子) |
| tactical_role | 字典 | `tactical_role.json` | 战术角色 (27 条种子) |
| competition | 字典 | `competition.json` | 赛事分类 (11 条种子) |
| role_category | 字典 | `role_category.json` | 职业类别 (5 条种子) |
| player_position_relation | 关联 | `player_position_relation.json` | 球员-位置 M:N |
| player_tactical_role_relation | 关联 | `player_tactical_role_relation.json` | 球员-战术角色 M:N |
| user_role_relation | 关联 | `user_role_relation.json` | 用户-职业类别 M:N |
| card_template | 支撑 | `card_template.json` | 状态图模板 |
| file_record | 支撑 | `file_record.json` | 文件上传记录 |
| audit_log | 支撑 | `audit_log.json` | 审核操作日志 |
| admin_permission | 支撑 | `admin_permission.json` | 管理员权限 (预留) |

> 完整字段定义见 `docs/schema/*.json`, 此处不重复列出.

---

## 4. API 设计

### 4.1 统一规范

- 基础路径: `/api/v1`
- 认证: `Authorization: Bearer <jwt_token>` (除标记 @Public 外)
- 响应格式:

```json
{
  "code": 0,
  "message": "success",
  "data": {}
}
```

- 分页:

```json
{
  "code": 0,
  "data": {
    "items": [],
    "total": 100,
    "page": 1,
    "pageSize": 20
  }
}
```

- 错误码:

| code | 说明 |
|------|------|
| 0 | 成功 |
| 400 | 参数校验失败 |
| 401 | 未登录 / token 过期 |
| 403 | 无权限 |
| 404 | 资源不存在 |
| 500 | 服务器内部错误 |

### 4.2 接口列表

#### 认证模块

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| POST | /auth/login/wechat | 微信登录 (code + 手机号) | 否 |
| GET | /auth/profile | 获取当前用户信息 | 是 |
| PUT | /auth/user-type | 设置用户类型 (球员/球队) | 是 |

#### 字典模块

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| GET | /dict/positions | 场上位置列表 | 否 |
| GET | /dict/tactical-roles | 战术角色列表 (按 group 分组) | 否 |
| GET | /dict/competitions | 赛事分类列表 | 否 |
| GET | /dict/role-categories | 职业类别列表 | 否 |

#### 球员模块

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| POST | /players | 创建球员档案 | 是 |
| GET | /players/me | 获取当前球员档案 | 是 |
| PUT | /players/me | 更新当前球员档案 | 是 |
| GET | /players | 球员列表 (筛选+分页) | 是 |
| GET | /players/:id | 球员详情 | 是 |

#### 球队模块

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| POST | /teams | 创建球队档案 | 是 |
| GET | /teams/me | 获取当前球队档案 | 是 |
| PUT | /teams/me | 更新当前球队档案 | 是 |
| GET | /teams | 球队列表 (筛选+分页) | 是 |
| GET | /teams/:id | 球队详情 | 是 |

#### 文件模块

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| POST | /files/upload | 上传文件 (multipart/form-data) | 是 |

请求参数: `file` (二进制), `purpose` (用途: avatar/logo/business_license/contract_proof/social_qr/gallery)

响应: `{ url, fileType, fileSize }`

#### 状态图模块

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| GET | /card-templates | 可用模板列表 | 是 |

> 状态图在小程序端通过 Canvas 2D 绘制, 不需要后端渲染接口.

#### 聊天模块

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| POST | /chat/user-sig | 生成腾讯云 IM UserSig | 是 |

> IM 消息收发通过腾讯云 IM SDK 直连, 后端仅负责生成 UserSig 和用户注册到 IM.

#### 管理员模块

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| GET | /admin/players | 球员列表 (含全状态) | 是 (admin) |
| GET | /admin/teams | 球队列表 (含全状态) | 是 (admin) |
| GET | /admin/players/:id | 球员详情 (管理员视角) | 是 (admin) |
| GET | /admin/teams/:id | 球队详情 (管理员视角) | 是 (admin) |
| PUT | /admin/players/:id | 编辑球员资料 | 是 (admin) |
| PUT | /admin/teams/:id | 编辑球队资料 | 是 (admin) |
| POST | /admin/players/:id/audit | 审核球员 (通过/驳回) | 是 (admin) |
| POST | /admin/teams/:id/audit | 审核球队 (通过/驳回) | 是 (admin) |

---

## 5. 核心流程设计

### 5.1 登录流程

```
小程序                         后端                    微信服务器
  |                             |                         |
  |-- wx.login() ------------->|                         |
  |                             |-- code2session -------->|
  |                             |<-- openid, session_key -|
  |                             |                         |
  |-- getPhoneNumber() ------->|                         |
  |   (微信手机号快速验证)       |-- 解密手机号             |
  |                             |-- 查找/创建 user        |
  |                             |-- 签发 JWT              |
  |<-- { token, userInfo } ----|                         |
  |                             |                         |
  |-- 本地存储 token            |                         |
  |-- 判断 user_type           |                         |
  |   0: 跳转身份选择页         |                         |
  |   1: 跳转首页 (球员)        |                         |
  |   2: 跳转首页 (球队)        |                         |
```

### 5.2 信息填写流程 (球员)

球员表单字段较多, 采用**分步表单**设计:

| 步骤 | 内容 | 对应 PRD 分组 |
|------|------|-------------|
| Step 1 | 姓名, 国籍, 证件号, 性别, 出生日期, 身高, 体重, 惯用脚 | 基本信息 |
| Step 2 | 户籍, 当前所在地, 学籍, 社保, 房产 | 学籍与社保 |
| Step 3 | 比赛类型, 场上位置, 战术角色 | 比赛与场上位置 |
| Step 4 | 职业状态, 合同信息, 生涯履历 | 职业状态与生涯履历 |
| Step 5 | 国字号经历, 高光履历, 可参与类型, 社交二维码 | 高光履历 + 求职与社交 |

- 每步本地暂存到 `wx.setStorageSync`
- 最后一步提交时整合为一个 `POST /players` 请求
- 前端先做完整性校验 (必填项), 再提交后端二次校验

### 5.3 筛选与列表

```
首页 (home/index)
  |
  |-- 根据当前 user_type 展示对应列表:
  |     user_type=1 (球员): 显示球队列表, 筛选条件为球队筛选
  |     user_type=2 (球队): 显示球员列表, 筛选条件为球员筛选
  |
  |-- 筛选组件 (filter-panel):
  |     展开/收起筛选面板
  |     选择条件后立即触发请求
  |     带分页 (下拉加载更多)
  |
  |-- 请求: GET /players?page=1&pageSize=20&location=xx&position=xx
  |         GET /teams?page=1&pageSize=20&location=xx&registration=xx
```

### 5.4 状态图生成与分享

```
选择模板 --> Canvas 2D 绘制 --> canvasToTempFilePath --> 预览
  |                                                       |
  |                                         保存到相册 <---+---> 转发分享
  |                                        (wx.saveImageToPhotosAlbum)
  |                                                       |
  |                                         wx.shareAppMessage (分享小程序卡片)
```

- 模板配置从 `GET /card-templates` 获取 (config_json 定义布局/配色)
- 绘制逻辑在 `utils/canvas.ts` 中: 根据模板 config 和球员数据, 在 Canvas 2D 上渲染
- 支持嵌入抖音/小红书二维码图片
- 分享小程序卡片, 携带球员 ID 参数, 打开后进入球员详情页

### 5.5 聊天流程

```
小程序                         后端                    腾讯云 IM
  |                             |                         |
  |-- POST /chat/user-sig ---->|                         |
  |                             |-- 生成 UserSig          |
  |<-- { userSig } ------------|                         |
  |                             |                         |
  |-- tim.login(userSig) ----->|                         |
  |                             |                    IM 服务器
  |-- tim.sendMessage() ------>|                         |
  |<-- onMessageReceived ------|                         |
  |                             |                         |
```

- IM 用户 ID 使用 `cuji_${user.id}` 格式
- UserSig 在后端通过腾讯云 IM HMAC 算法生成, 有效期 7 天
- 聊天入口: 球员详情页 / 球队详情页的「发起私聊」按钮
- 会话列表页展示所有历史会话 + 未读角标

---

## 6. 小程序页面路由与 TabBar

### 6.1 app.json 页面注册

```json
{
  "pages": [
    "pages/launch/index",
    "pages/login/index",
    "pages/home/index",
    "pages/player/form/index",
    "pages/player/result/index",
    "pages/player/detail/index",
    "pages/team/form/index",
    "pages/team/result/index",
    "pages/team/detail/index",
    "pages/card/select/index",
    "pages/card/preview/index",
    "pages/chat/list/index",
    "pages/chat/room/index",
    "pages/profile/index",
    "pages/admin/list/index",
    "pages/admin/review/index"
  ],
  "tabBar": {
    "list": [
      { "pagePath": "pages/home/index", "text": "首页" },
      { "pagePath": "pages/chat/list/index", "text": "消息" },
      { "pagePath": "pages/profile/index", "text": "我的" }
    ]
  }
}
```

### 6.2 页面访问权限

| 页面 | 访问条件 |
|------|---------|
| launch, login | 未登录可访问 |
| home, detail | 已登录, 已完成身份选择 |
| player/* | user_type = 1 (球员) |
| team/* | user_type = 2 (球队) |
| chat/* | 已登录 |
| profile | 已登录 |
| admin/* | user_type = 9 (管理员) |

---

## 7. 管理员端 (小程序内)

管理员通过小程序内专属页面操作, 不单独开发 Web 后台.

### 7.1 入口

- 个人中心页检测 `user_type === 9`, 显示「管理后台」入口
- 普通用户不可见该入口

### 7.2 功能页面

| 页面 | 功能 |
|------|------|
| admin/list | 球员/球队 Tab 切换, 按审核状态筛选 (待审核/已通过/已驳回), 分页列表 |
| admin/review | 查看完整资料, 通过/驳回操作, 驳回需填写原因, 支持编辑用户资料 |

### 7.3 权限控制

- 后端: `RolesGuard` 检查 `user_type === 9`
- 前端: 路由跳转前检查 user_type, 非管理员重定向首页

---

## 8. 文件上传

### 8.1 流程

```
小程序                         后端
  |                             |
  |-- wx.chooseImage() ------->|
  |-- wx.uploadFile() -------->|
  |   (file + purpose)         |-- Multer 接收文件
  |                             |-- 校验 (大小/类型)
  |                             |-- 存储 (本地 uploads/ 目录)
  |                             |-- 写入 file_record 表
  |<-- { url, fileType } ------|
```

### 8.2 文件限制

| 限制项 | 值 |
|--------|-----|
| 单文件大小 | 10MB |
| 图片类型 | jpg, jpeg, png |
| 用途 (purpose) | avatar, logo, business_license, contract_proof, social_qr, gallery |

### 8.3 存储

- V1.0 存储在服务器本地 `uploads/` 目录, NestJS 通过 `ServeStaticModule` 提供静态文件访问
- 后续可迁移至云存储 (COS/OSS), 仅需修改存储路径逻辑

---

## 9. 安全设计

### 9.1 认证与授权

| 项目 | 方案 |
|------|------|
| 登录认证 | 微信 code2session + JWT |
| Token 有效期 | 7 天 |
| Token 存储 | 小程序 `wx.setStorageSync('token', ...)` |
| 接口鉴权 | 全局 JWT Guard, @Public() 装饰器豁免 |
| 角色控制 | @Roles('admin') + RolesGuard |

### 9.2 数据安全

| 项目 | 方案 |
|------|------|
| 身份证号 | AES-256 加密存储, 仅管理员可解密查看 |
| 密码 | 无密码, 仅微信登录 |
| SQL 注入 | Prisma 参数化查询 |
| XSS | 后端输入过滤 + 前端 `wx:` 模板自动转义 |
| 文件上传 | 类型白名单 + 大小限制 + Multer |
| 限流 | ThrottlerGuard, 100 req / 60s |

---

## 10. 部署方案

### 10.1 Docker Compose

```yaml
services:
  mysql:
    image: mysql:8
    environment:
      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD}
      MYSQL_DATABASE: cuji
    volumes:
      - mysql_data:/var/lib/mysql
    ports:
      - "3306:3306"

  server:
    build: ./server
    depends_on:
      - mysql
    environment:
      DATABASE_URL: mysql://root:${DB_ROOT_PASSWORD}@mysql:3306/cuji
      JWT_SECRET: ${JWT_SECRET}
      WECHAT_APPID: ${WECHAT_APPID}
      WECHAT_SECRET: ${WECHAT_SECRET}
      IM_SDK_APPID: ${IM_SDK_APPID}
      IM_SDK_KEY: ${IM_SDK_KEY}
    ports:
      - "3000:3000"
    volumes:
      - uploads:/app/uploads

volumes:
  mysql_data:
  uploads:
```

### 10.2 环境变量

| 变量 | 说明 |
|------|------|
| DATABASE_URL | Prisma 数据库连接串 |
| JWT_SECRET | JWT 签名密钥 |
| JWT_EXPIRES_IN | JWT 有效期, 默认 `7d` |
| WECHAT_APPID | 微信小程序 AppID |
| WECHAT_SECRET | 微信小程序 AppSecret |
| IM_SDK_APPID | 腾讯云 IM SDKAppID |
| IM_SDK_KEY | 腾讯云 IM 密钥 (用于生成 UserSig) |
| UPLOAD_DIR | 文件上传目录, 默认 `./uploads` |
| UPLOAD_MAX_SIZE | 最大上传大小, 默认 `10485760` (10MB) |

---

## 11. 开发计划

> **注**: 以下阶段均已完成。项目已从原生小程序迁移至 Taro 4，所有 Phase 均已落地。

- ~~Phase 0: 项目初始化~~
- ~~Phase 1: 登录与身份选择~~
- ~~Phase 2: 球员建档~~
- ~~Phase 3: 球队建档~~
- ~~Phase 4: 列表与筛选~~
- ~~Phase 5: 状态图~~
- ~~Phase 6: 聊天~~
- ~~Phase 7: 管理员~~
- ~~Phase 8: 联调与优化~~
