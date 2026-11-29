# QuizNest

一个在浏览器中使用的本地题库与错题复习工具。导入自己的 JSON 单选题库，练习、保留进度，再把学习记录随时带走。

## 启动

**Windows：** 双击项目根目录的 `start.bat`。脚本会检查 Node.js 与 pnpm，首次缺少依赖时自动安装，然后启动服务并打开 `http://localhost:5173`。

首次启动后保持窗口打开；按 `Ctrl+C` 可停止服务。重复双击时，如果同一项目的服务已在运行，会直接打开网页，不再启动第二个服务。固定使用 5173 端口以保持本地数据的站点地址一致；其他程序或其他项目占用端口时，会显示提示。启动失败时窗口会保留错误信息。

需要 Node.js 和 pnpm。在项目根目录运行：

```powershell
pnpm install
pnpm dev
```

打开终端显示的本地地址，通常是 `http://localhost:5173`。Windows 下如受到执行策略限制，可使用 `pnpm.cmd`。

```powershell
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

生产构建位于 `apps/web/dist`。`pnpm --filter web preview` 可预览构建结果。

## 已实现

- **题库管理：** JSON 校验与预览、独立副本导入、搜索、重命名、题目浏览、删除和题库导出。新浏览器提供两套示例题库。
- **单选练习：** 全部／未练习／错题来源，章节与标签筛选，顺序／随机／难度递增，手动或即时提交，键盘操作、跳题和刷新后续练。
- **错题复习：** 自动收集错误、累计错误次数，答对后标记掌握；再次答错会重新进入待复习。支持查看解析与掌握状态筛选。
- **基础统计：** 历史已做题数、累计正确率、待复习与已掌握错题、本轮提交进度。
- **数据迁移与备份：** v1→v2→v3 迁移；完整备份包含题库、作答、错题、会话、设置与主题。恢复前必须下载当前备份并确认保存成功。
- **界面：** 题库列表、横向题库导航、独立数据管理页；答题时可通过题号跳转并查看各题作答状态。支持浅深色主题、共享选择器和弹窗、390px 手机到桌面布局与键盘焦点。

## 导入自己的题库

在大厅点击“导入题库”，下载示例，修改后以 UTF-8 JSON 保存。格式说明在 [JSON_FORMAT.md](apps/web/public/JSON_FORMAT.md)，示例在 [example.json](apps/web/public/samples/example.json)。文件上限 10 MB、10000 题，每题包含 2–12 个选项和一个正确答案。

全部题目通过校验后才能导入。每次导入生成新的内部 ID，避免覆盖既有题库与练习历史。题目内容通过文件维护；修改后再次导入会创建新题库，不自动继承旧题的学习记录。

“导出题库”只包含题库与题目；“导出完整备份”同时包含学习数据。更换设备、浏览器或清理浏览器存储前，先下载完整备份。导入与恢复文件上限均为 10 MB。

## 本地数据与限制

数据保存在当前浏览器、当前站点地址的 `localStorage`，不会上传服务器。不同域名、端口和浏览器拥有独立存储。保存失败时会提示并保留内存中的修改，应在关闭页面前导出备份。损坏或未知版本的数据不会被默认内容覆盖，可下载原始内容进行恢复。

当前支持页面加载后的本地使用；尚未实现安装式离线缓存。账号、自动跨设备同步、多选、CSV、应用内逐题编辑、复习调度和移动应用均属于后续规划。建议在一个标签页中管理数据，当前尚无跨标签页写入冲突合并。

## 结构

- `apps/web`：React + TypeScript + Vite 应用，包含现阶段业务与数据逻辑。
- `packages/core`、`packages/shared`、`packages/import-export`：预留共享模块，目前为空。
- `samples`、`scripts`：预留示例与辅助工具目录；当前导入示例随 Web 静态资源发布。

## English

QuizNest is a local question-bank and mistake-review app. It supports validated JSON single-choice imports, practice sessions, resumable progress, mistake mastery, bank export, and complete backup/restore. Data stays in this browser's local storage. Cloud synchronization, review scheduling, multi-choice questions, and native mobile apps are planned, not currently implemented.

## License

Currently not licensed.
