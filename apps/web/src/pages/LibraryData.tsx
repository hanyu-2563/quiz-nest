export function LibraryData({
  onTransfer,
  bankCount,
  questionCount,
  locked,
  onBackup,
  onRestore,
  onClear,
}: {
  onTransfer: () => void
  bankCount: number
  questionCount: number
  locked: boolean
  onBackup: () => void
  onRestore: () => void
  onClear: () => void
}) {
  return (
    <section className="library-data-page">
      <header className="page-toolbar">
        <div>
          <h1>数据管理</h1>
          <p>
            当前浏览器中保存了 {bankCount} 个题库、{questionCount} 道题。
          </p>
        </div>
      </header>
      <div className="settings-list">
        <section className="settings-row">
          <div><h2>局域网传输</h2><p>与同一 Wi-Fi 下的设备交换完整备份。</p></div>
          <button className="secondary-button" onClick={onTransfer}>局域网传输</button>
        </section>
        <section className="settings-row">
          <div>
            <h2>完整备份</h2>
            <p>导出全部题库、答题记录、错题、练习进度与设置。</p>
          </div>
          <button type="button" className="secondary-button" onClick={onBackup}>
            导出完整备份
          </button>
        </section>
        <section className="settings-row">
          <div>
            <h2>恢复备份</h2>
            <p>从备份恢复全部数据。恢复前需保存当前备份。</p>
          </div>
          <button
            type="button"
            className="secondary-button"
            onClick={onRestore}
          >
            恢复备份
          </button>
        </section>
        <section className="settings-row">
          <div>
            <h2>存储位置</h2>
            <p>数据保存在当前浏览器。更换浏览器或设备时，使用备份迁移。</p>
          </div>
          <span className="muted">本地存储</span>
        </section>
        <section className="settings-row destructive-row">
          <div>
            <h2>清空全部数据</h2>
            <p>删除所有题库和学习记录，并恢复默认设置。</p>
          </div>
          <button
            type="button"
            className="danger-button"
            disabled={locked || !bankCount}
            onClick={onClear}
          >
            清空全部数据
          </button>
        </section>
      </div>
    </section>
  )
}
