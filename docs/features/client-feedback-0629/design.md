# 甲方反馈 0629 — 海报照片位 / 聊天未读 / 品牌 logo 落地

> 来源：甲方消息（0629）。对应 issue：#113 海报照片位、#112 tab 未读角标、#114 品牌配色模板 / logo。

## 背景

甲方诉求：
1. 设计公司做的海报太难看，继续沿用现有的球员状态图海报，但**加一个放照片的位置**。
2. 聊天中未读消息**加数字提示**。
3. 新 logo（踢否 / tifo）已交付，**视觉上尽量多地用进 app**。

已确认决定：
- 海报照片走**独立「海报照片」上传字段**（不复用头像）。
- 未读提示做在**底部「消息」tab 的总未读数字角标**。
- Logo：新增一套品牌配色海报模板 + 把 logo 铺进多个界面。

## Logo 资源

交付 `docs/meeting/0629-踢否logo交付文件/`：**6 配色 × 10 排版 = 60 变体 + 1 色卡**。
拆解后放 `app/src/assets/logo/`，命名 `tifo-{lockup}-{color}.png`，透明 PNG、已裁边缩放：

- lockup：`icon`(240²) / `vertical`(480) / `horizontal`(720) / `emblem`(420) / `wordmark-cn`(420) / `wordmark-en`(420)
- color：`black / white / green(#CCFF66) / pink(#FF3399) / blue(#3300FF) / teal(#99FFCC)`

选 PNG 而非 SVG：微信小程序 `<Image>` 对 SVG 支持不可靠。

## Logo 落地位置
- 登录页（游客态）顶部 vertical 锁定
- 关于页 品牌区（替换 ⚽ emoji）
- 加载组件 brand-loading 中心图标
- 海报卡片落款/角标 + 品牌配色模板

## 任务 1 — 海报照片位（独立字段，全链路） · #113
- server：`schema.prisma` PlayerProfile 加 `posterPhotoUrl`，迁移 + DTO 白名单。
- app：`types/player.ts`、`edit/utils.ts`、`highlights-content.tsx` 加 `ImageUploader`；`utils/card/draw.ts` 加 `drawPhoto()`；`canvas.ts` 头部排照片位。

## 任务 2 — 底部「消息」tab 总未读角标 · #112
- `stores/unread.ts` 求和 `getConversations` 未读 + 订阅 `chatSocket`。
- `app-tabbar.tsx` chat tab `Tabbar.Item` 加 `value`。

## 任务 3 — 品牌配色海报模板 · #114
- `server/prisma/seed.ts` `cardTemplates` 加「踢否荧光」黑底 + 绿字 + 粉 accent。

## 交付
分支 `feat/client-feedback-0629`，验收后再定进 main。命名仍保持 TiFo。
