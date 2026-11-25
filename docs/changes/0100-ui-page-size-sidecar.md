---
status: done           # 2026-11-25 用户确认每页 size.json 并「开始吧」；v0.94.0 实施
created: 2026-11-25
approved: 2026-11-25
scope: src/host/capabilities/sketches, src/client/capabilities/sketches, src/assets/skills/project-ui, docs, scripts
requires: R-101
summary: UI/UX 页面像素尺寸改为每页 size.json（ui-html-size/v1）+ 画布尺寸浮层，移除拖角改视口
issue: 现在只能拖页面框的三个把手改自由尺寸，改不出精确像素，声明比例的页也会被拖成任意形状；改成显式输入，声明页只填高、自适应页填宽高，尺寸按页持久化。
---

# 0100 UI/UX 页面像素尺寸：每页 size.json + 画布尺寸浮层

> 关联需求：[R-101](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 现有契约：[sketches.md](../sketches.md) · `project-ui` 技能：[SKILL.md](../../src/assets/skills/project-ui/SKILL.md)
> 相关决策：D46（HTML 真源）/ D58（删除）/ D79（`index.json` 只读）/ D83（四态 + 自由尺寸）/ D84（自适应页）

**选路记录（2026-11-25）**：用户先选「写 `index.json` 的 `sizes`」（B），随后提出「写在对应 HTML 的 JSON 文件内」，
并确认采用**每页 `<id>.size.json`**（本提案路径 A）；`index.json` 保持 D79 的只读口径，不再需要 `sizes` / `indexDigest`。
用户同日回复「开始吧」，批准按 A 实施。

## 1. 背景与问题

R-95（D83）给画布加了「自由尺寸」：用户拖页面框右 / 下 / 角三个把手改 iframe 视口，宽 280–1920 / 高 240–1440，
按页面 id 只记 GUI 内存、不落盘。实际使用暴露三个问题：

1. **改不出精确像素**：拖动的落点靠手感，想要 1280×720 / 1024×768 这种明确目标只能反复试。
2. **声明比例和浏览偏好混在一起**：声明了 `data-vs-ratio="16:9"` 的页也能被拖成任意形状，设计意图被覆盖。
3. **不持久**：切页记住、重开 tab 就丢；用户想「这一页以后都按这个像素看」做不到。

R-96（D84）的自适应页已经有「排版」chip / 菜单的浮层模式，可以复用同一套交互位置；但尺寸是**页面级持久设置**，
比排版（只记内存）多一个写面，必须先定清楚归属。

## 2. 目标与非目标

### 2.1 目标

1. **显式输入**：页态头「尺寸」chip 打开浮层，直接填像素；去掉三个拖柄与拖拽状态。
2. **声明比例只填高**：`<html data-vs-ratio="16:9">` 的页只给「高」，宽按当前比例只读推导；改比例后宽跟着变。
3. **自适应页填宽高**：`auto` / 未声明比例页给宽 + 高两个输入。
4. **按页持久**：应用 / 恢复默认只在用户点击后写每页 `<id>.size.json`（`ui-html-size/v1`）；页面 HTML / 旁注 / `index.json` / notes 都不写。
5. **并发保护**：读单页回 `sizeDigest`，写入带 `baseSizeDigest`；文件被外部改过 → 409 `SKETCH_SIZE_STALE`，不覆盖。
6. **删除 / 改名**：删除页面连带删 `<id>.size.json`；AI / 用户改名时技能要求一起搬，插件不做自动迁移。
7. **降级**：缺文件 / 坏 JSON / 超限 / 符号链接只给 `sizeError`，页面照常打开并回落到声明 / 量测视口。

### 2.2 非目标

- **不写 `index.json`**：保持 D79「AI / 用户写、插件只读」；不做 `sizes` 映射，也不加 `indexDigest`。
- **不塞进 `annotations.json`**：旁注是用户请求，尺寸是视图状态；两者写盘时机与 digest 语义不同。
- **不写页面 HTML**：尺寸不进 `data-vs-size`，页面真源仍只由 AI / 用户改。
- **不做像素级设计器**：不改布局 / 坐标 / 图层；只改 iframe 的 CSS 视口像素。
- **不改沉浸态**：沉浸视口仍 = 舱尺寸（D87），尺寸设置只在四态编辑面生效。
- **不做预设**：手机 / 平板 / 720p / 1080p 等快捷档位留给后续，不阻塞本次。
- **不做按页尺寸的主页读数**：主页仍只读比例；尺寸只在页态头 / 浮层出现。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是 | `size.json` 的 envelope / 校验 / 读写只在 host `model/sketch.js`；声明页「只取高、按比例算宽」只在 client 一个纯函数；文档只投影。 |
| INV-2 双半身单向契约 | 是 | client 只经 `GET /sketches/item` 读、`POST /sketches/operations/pages/size` 写；host 只用 `node:` 文件 API。 |
| INV-3 永不 crash boot | 是 | 坏 / 缺 / 超限 / 符号链接 size 文件只给 `sizeError`；页面、旁注、清单照常；写失败回错误信封，不抛到 boot。 |
| INV-4 零外部运行时依赖 | 否 | 只用 `node:fs/promises` 与原生 DOM；不新增依赖。 |
| INV-5 副作用只在用户点击后 | **是（新增窄例外）** | 只在用户点「应用 / 恢复默认」时写 `.vibe-studio/sketch/<id>.size.json`；读面零写入；删除页面连带删；`index.json` / HTML / 旁注 / notes 仍只读。 |
| INV-6 长任务不阻塞 | 否 | 单文件读写，秒级；不开 job。 |
| INV-7 面板与工具共用 operation 层 | 是 | 新 `saveSize` operation 与将来的 agent 工具共用同一层；参数 / 校验 / 信封只有一份。 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 `AGENTS.md`、`docs/sketches.md`、`mainline.md`、`decisions.md`、`roadmap.md`、README / changelog、`project-ui` 技能、探针。 |
| INV-9 先提案后代码 | 是 | 本提案（approved 后实施）。 |
| 红线 R-A ~ R-J | 无 | 不新增依赖、不自行重启、不把需求状态写进 README。 |
| D46 / D58 / D79 | 是 | HTML 仍永不写；删除例外多删一个已知文件；`index.json` 仍只读。 |
| D83 / D84 | 是（收窄） | 自由尺寸改为显式尺寸 + 落盘；声明页不再可拖；自适应页的排版仍是内存态。 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（已选）** 每页 `<id>.size.json` | 新增 `model/sketch.js` 的 size 读写；`operations/handlers/index` 加一条 `POST /operations/pages/size`；client `ui-api` / `use-ui-panel` / `ui-canvas` / `ui-preview` 接入；删除页连带删 | host 4 文件、client 6 文件、探针、文档 | 多一个文件与一条 INV-5 例外；改名要一起搬；但写面只碰一页，AI 不改它，`index.json` 保持只读 | **采用** |
| B 写 `index.json` 的 `sizes` | `index.json` 加 `sizes`；`GET /sketches` 加 `indexDigest`；写入带 baseDigest；改 D79 | host 2 文件 + 契约变更 | 共享写者：AI 重写 `index.json` 可能丢 `sizes`；要改 D79 与 `docs/sketches.md` §8；一个页面尺寸写全局文件 | 否决（用户先选过后改口） |
| C 并进 `<id>.annotations.json` | 旁注文件加 `viewport` 字段；保存旁注 / 尺寸互相带 digest | client + host 旁注协议 | 语义混：旁注是用户请求，尺寸是视图状态；未保存旁注 / 尺寸会互相触发 dirty / stale；AI 读旁注时会看到尺寸 | 否决 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/sketches/model/sketch.js` | 新增 `SIZE_EXT` / `SIZE_FORMAT` / `sizePathOf` / `readSizeFile` / `serializeSavableSize` / `saveSize`；`readPage` 增量回 `size*`；`deletePage` 连带删 size |
| `src/host/capabilities/sketches/controller/operations.js` | 新增 `saveSize` |
| `src/host/capabilities/sketches/controller/handlers.js` | 新增 `saveSize` handler |
| `src/host/capabilities/sketches/index.js` | 新增路由 `POST /operations/pages/size`；错误码 `SKETCH_SIZE_STALE: 409` |
| `src/client/capabilities/sketches/model/ui-api.js` | 新增 `saveSize`；item 归一化 `size` / `sizeDigest` / `sizeUpdatedAt` / `sizeError` |
| `src/client/capabilities/sketches/viewmodel/use-ui-panel.js` | 保存 / 清空 size 的动作与错误处理；item 状态带 size |
| `src/client/capabilities/sketches/viewmodel/use-ui-canvas.js` | 删 `free` 内存；新增 `uiClampSize` / `uiResolvedViewportOf`（声明页只取高）；`uiFrameOf` 的 `free` → `size` |
| `src/client/capabilities/sketches/view/ui-canvas.js` | 页态头加「尺寸」chip / 浮层；删拖柄 / free chip / reset；Esc 分层加 size 浮层 |
| `src/client/capabilities/sketches/view/ui-preview.js` | 删 grip / drag / freeSize；接收持久 size 并算视口；`data-vibe-ui-free` → `data-vibe-ui-size` |
| `src/client/capabilities/sketches/constants.js` | 文案从「自由」改「尺寸」；新增浮层 / 校验 / stale 文案；错误码提示 |
| `src/client/capabilities/sketches/view/theme.js` | 删 `.vibe-ui-grip`；新增尺寸浮层 / 输入 / 按钮样式 |
| `scripts/probe-host.mjs` / `scripts/probe-client.mjs` | 读写 / 清空 / 删除 / stale / 符号链接 / 声明页只取高 / 无拖柄断言 |
| `AGENTS.md` / `docs/sketches.md` / `docs/mainline.md` / `docs/decisions.md` / `docs/roadmap.md` / `README.md` / `docs/changelog*` / `project-ui` 技能 | 契约、INV-5、决策 D90、需求 R-101、版本记录 |
| `.vibe-studio/sketch/rightbar-ui--page-size.html` / `.notes.json` / `index.json` | 设计稿从 `index.json` 口径改为每页 `size.json`；登记为 `rightbar-ui` 子页（draft） |

## 6. 行为变化

- 页态头的只读视口读数 / 「自由 W×H」chip / 「按声明」按钮，改成一颗「尺寸 W×H ▾」按钮；点开浮层填像素。
- 三个拖柄（右 / 下 / 角）与相关 pointer 拖拽逻辑删除；预览舱只剩只读页面。
- 已声明比例的页只显示「高」输入，宽只读；自适应页显示「宽 + 高」。
- 应用 / 恢复默认写 / 删 `<id>.size.json`；页面 HTML / 旁注 / notes / `index.json` 不写。
- 删除页面连带删 size 文件；`GET /sketches/item` 多回 `size*` 字段；新路由与 409 `SKETCH_SIZE_STALE`。
- 沉浸态、交互态、演示态、聚焦态不认 size 覆盖（沉浸 = 舱尺寸；交互 / 聚焦沿用当前 frame；演示不画检查器）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 每页多一个文件（≤ 50 页） | 目录变长；`ls` 噪音 | 删除该文件即回默认；无迁移脚本 |
| 改名 / 删页漏搬 / 漏删 | 孤儿 size 文件 / 尺寸丢失 | 删除 / 改名由 AI / 用户同步；插件 deletePage 已连带删；孤儿文件只被忽略，不报错 |
| 外部编辑 size 文件 | digest 冲突 409；不覆盖 | 提示重新载入；用户 / AI 可删文件回默认 |
| 声明比例变化后宽变 | 用户看到不同宽 | 这是声明页的口径；要固定宽高请把页面改成 `auto` 或改声明 |
| 去掉拖拽后有用户不习惯 | 操作路径变化 | 输入框仍可键盘操作；保留「恢复默认」；回滚即恢复 drag 代码与 `.vibe-ui-grip` |

## 8. 验证

- `pnpm check`：双探针 + 文档闸门 + 台账 + 工作流全绿。
- host 探针：size 缺文件 / 正常读 / 写 / 清空 / stale / 符号链接 / 超限 / 删除连带删；`index.json` 不被改。
- client 探针：声明页只取高、宽按比例；自适应页宽高；无 grip / 无 free chip；浮层开关 / Esc / 应用 / 恢复默认；409 文案。
- 实机：右栏 UI/UX → 页面 → 尺寸 chip → 填 1280×720（声明 16:9）→ 应用 → 刷新 / 重开 tab 仍在；改页面声明为 4:3 → 宽变 960；自适应页填 1024×768 → 应用；恢复默认 → 回声明 / 量测；删除页面 → size 文件消失；手工改 size 文件后再次应用 → 409。
- 验收：页面框像素与输入一致（放不下时只缩不放）；页面 HTML / 旁注 / notes / `index.json` 字节不变；重开 tab 尺寸保留。

## 9. 需要你拍板

- [x] 选路径 A（每页 `<id>.size.json`；用户 2026-11-25 确认并「开始吧」）。
- [x] 文件名 `<id>.size.json` / 格式 `ui-html-size/v1` / 解析后 `{width,height}`。
- [x] `sizeDigest` + 409 `SKETCH_SIZE_STALE`。
- [x] 声明页只填高、宽按当前比例重算；自适应页填宽高。
- [x] 不做预设；沉浸态不受影响。

## 10. 实施记录

- **v0.94.0 落地**：host 新增 `SIZE_*` / `sizePathOf` / `readSizeFile` / `saveSize`，`GET /sketches/item` 增量回 `size*`，`deletePage` 连带删 size，路由 `POST /operations/pages/size`，错误码 `SKETCH_SIZE_STALE`；client 新增 `saveUiSize` / item 归一化 / panel `saveSize` / `UiSizePop` + 页态头「尺寸」chip / `uiSizeViewportOf`，删除 grips、free chip、free 内存；`lib/client.js` 重建。
- **验证**：`pnpm check` 双探针 / 文档闸门 / 台账 / 工作流全绿；host 探针覆盖 size 读 / 写 / 清空 / stale 409 / 越界 400 / 坏 JSON / 超限 / 符号链接 / 删页连带；client 探针覆盖 API 路径与请求体、item 归一化、尺寸 chip / 浮层（声明只填高、自适应填宽高）、Esc 分层与样式缺失检查。
- **偏差**：无。预设、主页尺寸读数、沉浸态尺寸按非目标留待后续；`index.json` 保持只读。
- **重启**：host 与 client 都变了，需重启该 profile 的 GUI。