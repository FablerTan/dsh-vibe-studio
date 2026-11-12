# <id>

<displayName>

> 由 dsh-vibe-studio 于 <createdAt> 初始化（模板 dsh-plugin）。这个文件与 AGENTS.md
> 都只是起点，按项目实际情况改写。

## 这个插件做什么

（一句话说明用途，再补两三条能力清单。）

## 激活

```bash
dsh plugin --profile <name> add link:<本目录绝对路径>
# 装完需重启该 profile 的 GUI 才生效
```

## 结构

- `src/index.js`：host 组合根（只做装配）
- `vibe-studio.json`：dsh-vibe-studio 的项目锚点（不要删）
- `.agents/skills/`：创建时选中的技能副本（若存在）
- `.vibe-studio/`：技能维护的项目数据（若存在）
- `cordis.patch.yml`：bundle patch（把插件行插入 profile roster）
- `AGENTS.md`：给 agent / 人的入口与纪律

## 开发

```bash
pnpm check     # 默认只做 node --check；新增 src/** 文件后按需扩展 scripts.check
```
