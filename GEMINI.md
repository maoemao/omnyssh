---
description: User's personal fork of OmnySSH (macOS Tauri 2 + SvelteKit + Rust) — custom enhancements, server script conventions, and build workflow.
---

# OmnySSH 个人定制版（项目记忆）

本仓库是基于 [OmnySSH](https://github.com/timhartmann7/omnyssh) 的个人 Fork，主要用于在 macOS 上管理个人 VPS（SSH 登录、实时状态监控、SFTP 文件传输、快捷命令 Snippets）。

## 已完成的定制改造

1. **Snippets 结果支持 Markdown 展示**
   - [snippetMarkdown.ts](file:///Users/maogee/Documents/my_projects/omnyssh/crates/omnyssh-gui/ui/src/lib/utils/snippetMarkdown.ts)：零依赖 Markdown 渲染器，自动将 `pm2 status` 等 Unicode 框线表格转为可横向滚动的 HTML 表格，并高亮常见服务状态（`online`/`active`/`running` 绿，`errored`/`stopped`/`failed` 红）。
   - [SnippetResults.svelte](file:///Users/maogee/Documents/my_projects/omnyssh/crates/omnyssh-gui/ui/src/lib/screens/SnippetResults.svelte) & [Modal.svelte](file:///Users/maogee/Documents/my_projects/omnyssh/crates/omnyssh-gui/ui/src/lib/components/Modal.svelte)：结果弹窗拓宽至 `max-w-4xl`，支持 **Markdown / Raw** 视图切换与一键 **Copy**，底部为 macOS 悬浮滚动条预留了安全间距。

2. **Snippets 置顶（Pin）功能**
   - [stores/snippets.ts](file:///Users/maogee/Documents/my_projects/omnyssh/crates/omnyssh-gui/ui/src/lib/stores/snippets.ts) & [Snippets.svelte](file:///Users/maogee/Documents/my_projects/omnyssh/crates/omnyssh-gui/ui/src/lib/screens/Snippets.svelte)：支持点击图钉图标将常用命令置顶，状态持久化在 `localStorage`（`omnyssh.pinnedSnippets`），重命名/删除自动同步。

3. **Run 弹窗交互优化**
   - [SnippetRunner.svelte](file:///Users/maogee/Documents/my_projects/omnyssh/crates/omnyssh-gui/ui/src/lib/screens/SnippetRunner.svelte)：仅有一台服务器时自动默认勾选。
   - **参数自动识别**：[snippetForm.ts](file:///Users/maogee/Documents/my_projects/omnyssh/crates/omnyssh-gui/ui/src/lib/screens/snippetForm.ts) 与 [snippets.rs](file:///Users/maogee/Documents/my_projects/omnyssh/crates/omnyssh-gui/src/commands/snippets.rs) 自动从命令中提取 `{{xxx}}` 占位符，无需再手动填写 Params 栏。
   - **后台自动拉取服务下拉框**：当命令包含 `pm2` 或 `applogs` 且带 `{{app}}` / `{{service}}` / `{{name}}` 时，勾选主机后自动后台调用 `list_pm2_apps`（执行 `pm2 jlist`）或 `list_applogs_apps`（读取服务器 `/usr/local/bin/applogs`），在弹窗左下角提供 `ALL` + 各服务的下拉选择。

## 服务器约定

- 服务器上部署了统一日志脚本 `/usr/local/bin/applogs`（用法：`applogs <all|ai50|github|blog|popcorn-web|popcorn-cron|nginx> [行数]`），支持 systemd、PM2 和 Nginx 日志一键查看。

## 本地开发与打包（macOS）

```bash
# 启动开发模式（在 crates/omnyssh-gui 目录下）
cd crates/omnyssh-gui
tauri dev

# 打包正式版 .dmg 安装包
cd crates/omnyssh-gui
tauri build
# 输出位置：target/release/bundle/dmg/
```
