# QuizNest

[English](#english) | [中文](#中文)

---

## English

QuizNest is a local-first web app for practicing single-choice questions. Choose a bank on the home page to start or resume a session. On Windows, launch the app with `start.bat` from the project root.

### Core Features

- **Question banks:** import a JSON bank as an independent copy, rename it, or browse its questions by chapter.
- **Practice:** filter by chapter, difficulty, or tag. Choose sequential, random, or increasing-difficulty order. In random mode, set a question count or leave it blank to practice all matches.
- **Mistake review:** incorrect answers enter the bank’s mistake list. After answering correctly in review, you can mark the question as mastered.
- **Favorites and notes:** star a question to practice it again in a favorites-only session, or save a personal note alongside it.
- **Local progress:** the browser saves your session, answers, and settings. Global preferences control answer submission and the light or dark theme.
- **Import and export:** share a bank as question-only JSON. To move progress, favorites, and notes to another browser or device, export and restore a full backup.
- **Statistics:** see how many distinct questions you have practiced, your overall accuracy, and how many mistakes are pending or mastered.

### Project Structure

- `apps/` contains the Web app and directories reserved for future services:
  - `web/`: React, TypeScript, and Vite application. Practice logic, storage, and JSON validation are in `src/utils/`.
  - `mobile/`: reserved for a mobile application.
  - `api/`: reserved for a backend API.
- `packages/` reserves space for reusable modules:
  - `core/`: domain logic.
  - `shared/`: shared types and utilities.
  - `import-export/`: import and export logic.
- `samples/question-banks/` is reserved for sample banks. The Web app includes a downloadable [example bank](apps/web/public/samples/example.json) and a [JSON format guide](apps/web/public/JSON_FORMAT.md).
- `scripts/` contains the local service check used by `start.bat`.

---

## 中文

QuizNest 是一个在浏览器本地保存学习进度的单选题练习应用。在首页选择题库，即可开始新练习或接着上次的位置继续。Windows 用户可双击项目根目录的 `start.bat` 启动。

### 核心功能

- **题库管理：** 导入 JSON 文件后生成独立题库，可重命名，也可在题目目录中按章节浏览。
- **刷题流程：** 按章节、难度或标签筛题，选择顺序、随机或难度递增练习。随机练习可指定抽题数量，留空则练习全部匹配题目。
- **错题复习：** 答错的题目自动进入该题库的错题列表。在错题复习中答对后，可手动标记为已掌握。
- **收藏与笔记：** 刷题时可收藏题目、记录错因或解题思路。下次在「练习设置」中选择「收藏题」，即可集中复习。
- **本地进度：** 浏览器保存练习进度、作答记录和设置。可在全局设置中调整答案提交方式，切换浅色或深色主题。
- **导入导出：** 分享题库时可单独导出题目 JSON。换浏览器或设备时，导出并恢复完整备份即可迁移学习进度、收藏和笔记。
- **学习统计：** 查看历史已做题数、累计正确率，以及待复习和已掌握的错题数。

### 项目结构

- `apps/` 存放 Web 应用及预留的应用目录：
  - `web/`：使用 React、TypeScript 和 Vite 构建的 Web 应用，练习逻辑、本地存储和 JSON 校验位于 `src/utils/`。
  - `mobile/`：预留的移动端应用目录。
  - `api/`：预留的后端 API 目录。
- `packages/` 为后续可复用模块预留目录：
  - `core/`：核心业务逻辑。
  - `shared/`：共享类型与工具函数。
  - `import-export/`：导入导出逻辑。
- `samples/question-banks/` 为示例题库预留。Web 应用提供可下载的[示例题库](apps/web/public/samples/example.json)和 [JSON 格式说明](apps/web/public/JSON_FORMAT.md)。
- `scripts/` 存放 `start.bat` 使用的本地服务检查脚本。

---

## License

Currently not licensed.
