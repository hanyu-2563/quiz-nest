# QuizNest JSON 题库格式 v1

从应用内“导入题库”下载示例，修改后以 UTF-8 保存为 `.json` 文件。

顶层固定包含 `format: "quiznest.question-bank"`、`version: 1`、`bank`、`questions`。

`bank` 包含 `id`（非空唯一名称）、`name`、`description`（可为空文本）、`tags`（文本数组，可为空）。

每道题包含：

| 字段 | 内容 |
| --- | --- |
| id | 题库内唯一、非空的题目 ID |
| bankId | 与 bank.id 一致 |
| type | 固定 single-choice |
| content | 非空题干，以纯文本显示 |
| choices | 2–12 个选项，每项包含唯一 id 和非空 content |
| answerChoiceIds | 只有一个元素，必须指向该题现有选项 ID |
| explanation | 解析文本，可为空 |
| tags | 文本数组，可为空 |
| difficulty | 可选，easy / medium / hard |
| chapter / module | 可选文本 |

沿用原文章节标题；没有章节时省略 chapter，系统统一显示为“第一章”。仅在原文明确标注难度时填写 difficulty，否则归为“未标注”。单次导入上限为 10 MB、10000 题。所有题目校验通过后才允许导入；不支持多选、CSV 或 HTML 内容。每次导入会生成新的内部 ID，原题库与学习记录不受影响。

“导出题库”只包含题目和题库信息。“完整备份”包含所有题库、作答、错题、会话、设置和主题，使用另一种格式 `quiznest.backup` v1。恢复完整备份会整体替换数据；先下载当前备份，并确认保存成功。

题目内容暂通过文件维护。修改后再导入会产生独立题库，不会把旧作答自动映射到新题目。
