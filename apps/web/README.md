# QuizNest Web

React + TypeScript + Vite，使用 pnpm workspace 从根目录运行。

```powershell
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

详见根目录 [README](../../README.md)。题库 JSON 模板和格式说明随 `public/` 静态资源发布。

本地数据结构为 v3。v1、v2 迁移代码及测试保留，迁移不会删除旧存储键。React state 管理视图和数据，核心练习逻辑集中在 `src/utils/practice.ts`；题库校验、完整备份和记录关联验证分别在 `questionBank.ts`、`localData.ts`。
