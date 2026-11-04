# dsh-project-init

DSH 的**项目初始化面板**插件（自制，独立 git 仓；host + client 双半身）。

> **状态：v0.2.0 空骨架，功能未实现**（2026-11-04 初始化）。
> v0.2.0 已落地结构约束：手写源码在 `src/`，`lib/` 预留构建产物，`docs/` + `AGENTS.md` +
> `pnpm check` 闸门就位；接口与面板在 v1 落地。工程形态对齐兄弟插件
> `self-made/dsh-image-studio/`、`self-made/dsh-live-preview/` 的「源码 / 产物分离」。

## 这个插件要做什么（规划）

把「新建一个 DSH 项目」从命令行搬进 GUI：左栏新增「初始化」入口，主区是一块四步看板
（基本信息 / 技能组合 / 项目结构 / 创建与检查）。创建前可看 `--dry-run` 计划与文件树，
创建后逐行看日志，并可再跑一次检查。

原则：**面板不复制脚手架规则**——字段校验、id 推导、ASCII 描述、版本一致性都留给外部脚手架
脚本判定，面板只做即时提示与错误展示，保持单一实现源。

规划中的 host 契约（均未实现）：

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| GET | `/dsh-project-init/catalog` | 技能目录 / 模板 / 默认值 |
| POST | `/dsh-project-init/run` | 起 `dry-run` / `create` / `check` 任务，返回 `jobId` |
| GET | `/dsh-project-init/state?job=` | 轮询任务状态与逐行日志 |
| POST | `/dsh-project-init/cancel` | 取消当前任务 |

agent 工具规划为 `project_init`（`action: catalog | scaffold | check`），与面板共用同一个
operation 层。界面文案预留走 client locale 服务（`label` 用 thunk，切语言不用重注册）。

## 用法

当前为空骨架：装进 profile 后**无任何可见 UI / 工具副作用**，只用于把 link + bundle 组合
链路验通。接口与面板在 v1 落地。

## 激活

```bash
dsh plugin --profile <name> add link:/Users/fabler/dsh/dsh-plugin/self-made/dsh-project-init
# 装完需重启该 profile 的 GUI 才生效

# 验证
ls -la ~/.dsh/profiles/<name>/node_modules/dsh-project-init
cat ~/.dsh/profiles/<name>/package.json     # dependencies + dsh.profile.bundles

# 回滚
dsh plugin --profile <name> remove dsh-project-init
```

## 结构

```
dsh-project-init/
├── package.json          # name + main / exports（指向 src/）+ dsh.bundle.patch + dsh.client
├── cordis.patch.yml      # bundle patch：把插件行插入 profile roster
├── src/                  # 全部手写源码（唯一源码位置）
│   ├── index.js          # host 组合根：export name + apply(ctx)
│   └── client.js         # client 组合根：手写 ModuleLoader 注册壳（过渡态）
├── lib/                  # 构建产物预留目录（当前为空，不放手写源码）
├── docs/                 # 长期文档：structure.md（结构约束单一来源）
├── scripts/              # check-docs.mjs（文档↔源码配对 + 版本一致）
├── AGENTS.md             # 各目录用途、文档位置、开发纪律、验收命令
├── README.md
└── .gitignore
```

规划中、尚未落地：`openspec/`、`.agents/skills/`、`locale/{en,zh}.json`、`icon.svg`、`tests/`；
client 半身需要 JSX 时接 Vite 构建链（`src/client.tsx` → `lib/client.js`，路径与纪律见
[`docs/structure.md`](./docs/structure.md) §7）。

## 文档索引

| 文档 | 内容 |
| --- | --- |
| [`docs/structure.md`](./docs/structure.md) | 目录布局、分层与依赖方向（MVVM / MVC）、产物边界、迁移路线、自检 |
| [`AGENTS.md`](./AGENTS.md) | 各目录 / 文件用途地图、文档位置、硬性纪律、验收命令 |
| [`../../AGENTS.md`](../../AGENTS.md) | 仓库级纪律：范围约束、提交纪律、链接加载 |
| [`../../docs/dsh-ui-render-tree.md`](../../docs/dsh-ui-render-tree.md) | 渲染树 / UI 选座速查（面板占座时先读） |

## 开发

```bash
pnpm check     # 语法检查（src/index.js、src/client.js）+ 文档↔源码配对 + 版本一致
```

## 版本历史

- **v0.2.0**（2026-11-04）：结构约束落地——手写源码迁入 `src/`，`lib/` 改为构建产物预留目录，
  新增 `docs/structure.md`、`AGENTS.md`、`scripts/check-docs.mjs` 与 `pnpm check` 闸门；
  无功能实现。
- **v0.1.0**（2026-11-04）：初始化空骨架——bundle 元数据、host / client 空入口。
  无功能实现。
