# State Management

使用 React state 和 `localStorage` 管理状态，当前数据格式为 v3。

`useLocalStorage` 统一处理状态变更与保存结果。变更在事件处理阶段计算一次并同步保存，避免在 React updater 中执行存储副作用或重复提交。存储失败保留内存中的修改，并提示导出备份；恢复备份只有写入成功才替换当前状态。

`storageSchema.ts` 保留旧 v2 记录校验；`storageMigration.ts` 处理 v1→v2，`localData.ts` 处理 v2→v3、完整备份与题库删除。损坏或未知版本数据阻止写入并允许下载原始数据。迁移成功后保留旧存储键作为恢复依据，v3 优先读取。

当前不引入 Zustand、Redux 或其他状态管理库。
