# skills/ — 项目内技能目录（真实目录）

本项目里的技能由 **dsh-vibe-studio** 在创建 / 纳管时按选择**拷入真实目录**（不是指向仓库外部的符号链接），
项目可以独立分发 / 换机器。每个技能 = 一个子目录 + `SKILL.md`（YAML frontmatter 至少含 `name` 与 `description`）。

```text
skills/<技能名>            # 真实目录（创建时拷入；也允许手工放真实目录）
.dsh/skills/<技能名>       # -> ../../skills/<技能名>     # DSH 发现目录（相对链接）
```

## 增删技能

- 加：把技能目录放进 `skills/<新技能>`（或从来源拷入），再 `npm run skills:link`；
- 删：删掉 `skills/<旧技能>`，再 `npm run skills:link`（会清掉悬空的 `.dsh/skills` 链接）；
- `npm run check` 校验「每条 `skills/*/SKILL.md` 都有 `.dsh/skills` 链接、且链接不悬空」。

## 注意

- `.dsh/skills` 里是**相对链接** `../../skills/<技能名>`，项目整体移动 / 拷贝不会悬空。
- 技能文件随项目入库；不要在这里放缓存（`data/cache`）或 `node_modules`。

## 首次安装

安装方式：`<skillsMode>`
来源：`<skillsSource>`
