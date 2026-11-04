# dsh-project-init

DSH 的**项目初始化面板**插件（自制，独立 git 仓；host + client 双半身）。

> **状态：v0.1.0 空骨架，功能未实现**（2026-11-04 初始化，工程形态参照
> `self-made/dsh-obsidian-bridge/`：手写 `lib/`，无构建链路、无 openspec）。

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
├── package.json          # name + dsh.bundle.patch + dsh.client（link 加载的必要元数据）
├── cordis.patch.yml      # bundle patch：把插件行插入 profile roster
├── lib/
│   ├── index.js          # host 半身（空骨架：只导出 name / apply）
│   └── client.js         # client 半身（手写 ModuleLoader 注册壳，未占座位）
├── README.md
└── .gitignore
```

规划中、尚未落地的文件：`docs/`（长期文档）、`locale/{en,zh}.json`、`icon.svg`；
client 半身需要 JSX 时再接构建链路（参照 `self-made/dsh-live-preview/`）。

## 版本历史

- **v0.1.0**（2026-11-04）：初始化空骨架——bundle 元数据、host / client 空入口。
  无功能实现。
