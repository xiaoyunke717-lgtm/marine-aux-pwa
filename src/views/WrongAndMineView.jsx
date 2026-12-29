import React, { useMemo, useRef, useState } from 'react';
import { exportJsonDownload } from '../utils/pwa';
import { validateBackup } from '../utils/storage';
import { IconStar } from '../components/Icons';
import Modal from '../components/Modal';

export default function WrongAndMineView({
  bank,
  state,
  onChangeWrongRule,
  onRemoveWrong,
  onToggleFav,
  onStartPractice,
  onOpenDeckItem,
  onUpdateSettings,
  onClearDrawings,
  onImportState,
  onResetAll,
  notify
}) {
  const [subTab, setSubTab] = useState('wrong'); // 'wrong' | 'fav' | 'settings'
  const [chFilter, setChFilter] = useState('all');
  const [sortBy, setSortBy] = useState('wrongCount');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [exportModalText, setExportModalText] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef(null);

  const itemMap = useMemo(() => {
    const m = new Map();
    bank.mcq.forEach(q => m.set(q.id, { ...q, kind: 'mcq' }));
    bank.diagrams.forEach(d => m.set(d.id, { ...d, kind: 'diagram' }));
    bank.shortAnswers.forEach(s => m.set(s.id, { ...s, kind: 'short' }));
    return m;
  }, [bank]);

  const filterList = ids => {
    let list = ids.map(id => itemMap.get(id)).filter(Boolean);
    if (chFilter !== 'all') {
      list = list.filter(it => it.kind === 'mcq' && it.chapterId === chFilter);
    }
    return list;
  };

  const wrongList = useMemo(() => {
    let list = filterList(state.wrongIds);
    if (sortBy === 'wrongCount') {
      list = [...list].sort(
        (a, b) => (state.records[b.id]?.wrongCount || 1) - (state.records[a.id]?.wrongCount || 1)
      );
    }
    return list;
  }, [state.wrongIds, state.records, chFilter, sortBy, itemMap]);

  const favList = useMemo(() => filterList(state.favorites), [state.favorites, chFilter, itemMap]);
  const drawingCount = Object.keys(state.drawings || {}).length;

  const handleOpenItem = (it, list) => {
    if (it.kind === 'mcq') {
      const mcqList = list.filter(x => x.kind === 'mcq');
      const idx = Math.max(0, mcqList.findIndex(x => x.id === it.id));
      onStartPractice({
        modeKey: subTab === 'wrong' ? 'wrong_book' : 'fav_book',
        title: subTab === 'wrong' ? '错题攻坚' : '收藏专项',
        questionIds: mcqList.map(x => x.id),
        initialIndex: idx
      });
    } else {
      onOpenDeckItem(it.id);
    }
  };

  const handleExport = () => {
    const payload = JSON.stringify(state, null, 2);
    const filename = `船舶辅机刷题进度_${new Date().toISOString().slice(0, 10)}.json`;
    const res = exportJsonDownload(filename, payload);
    notify(res.message);
  };

  const handleFileImport = e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const check = validateBackup(String(reader.result || ''));
      if (!check.ok) return notify(check.error);
      onImportState(check.state);
      notify('学习进度已成功恢复！');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handlePasteImport = () => {
    const check = validateBackup(pasteText);
    if (!check.ok) return notify(check.error);
    onImportState(check.state);
    setPasteOpen(false);
    setPasteText('');
    notify('学习进度已恢复！');
  };

  const renderCardTitle = it => {
    if (it.kind === 'mcq') return `Q${it.no}. ${it.stem}`;
    if (it.kind === 'diagram') return `[系统图] ${it.title}`;
    return `[简答 #${it.no}] ${it.stem}`;
  };

  return (
    <div className="page-scroll">
      <div className="page-header-row">
        <h1 className="page-h1">错题与设置</h1>
      </div>

      <div className="seg-row">
        <button
          className={`seg-btn ${subTab === 'wrong' ? 'is-active' : ''}`}
          onClick={() => setSubTab('wrong')}
        >
          错题 ({state.wrongIds.length})
        </button>
        <button
          className={`seg-btn ${subTab === 'fav' ? 'is-active' : ''}`}
          onClick={() => setSubTab('fav')}
        >
          收藏 ({state.favorites.length})
        </button>
        <button
          className={`seg-btn ${subTab === 'settings' ? 'is-active' : ''}`}
          onClick={() => setSubTab('settings')}
        >
          设置与备份
        </button>
      </div>

      {(subTab === 'wrong' || subTab === 'fav') && (
        <>
          {subTab === 'wrong' && (
            <div className="card rule-card">
              <div className="rule-row">
                <span className="rule-label">错题移出规则</span>
                <div className="rule-pills">
                  {[
                    { k: '1', label: '答对1次移出' },
                    { k: '2', label: '连对2次移出' },
                    { k: 'manual', label: '仅手动移出' }
                  ].map(r => (
                    <button
                      key={r.k}
                      className={`rule-pill ${state.settings.wrongRule === r.k ? 'is-active' : ''}`}
                      onClick={() => onChangeWrongRule(r.k)}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
              {wrongList.filter(x => x.kind === 'mcq').length > 0 && (
                <div className="rule-actions">
                  <div className="sort-pills">
                    <button
                      className={`mini-chip ${sortBy === 'wrongCount' ? 'is-active' : ''}`}
                      onClick={() => setSortBy('wrongCount')}
                    >
                      高频错题优先
                    </button>
                    <button
                      className={`mini-chip ${sortBy === 'recent' ? 'is-active' : ''}`}
                      onClick={() => setSortBy('recent')}
                    >
                      最近做错
                    </button>
                  </div>
                  <button
                    className="btn-primary btn-sm"
                    onClick={() => {
                      const mcqIds = wrongList.filter(x => x.kind === 'mcq').map(x => x.id);
                      onStartPractice({
                        modeKey: 'wrong_book',
                        title: '错题攻坚',
                        questionIds: mcqIds,
                        initialIndex: 0
                      });
                    }}
                  >
                    开刷单选 ({wrongList.filter(x => x.kind === 'mcq').length})
                  </button>
                </div>
              )}
            </div>
          )}

          {subTab === 'fav' && favList.filter(x => x.kind === 'mcq').length > 0 && (
            <button
              className="btn-primary btn-block mt-12"
              onClick={() => {
                const mcqIds = favList.filter(x => x.kind === 'mcq').map(x => x.id);
                onStartPractice({
                  modeKey: 'fav_book',
                  title: '收藏单选专项',
                  questionIds: mcqIds,
                  initialIndex: 0
                });
              }}
            >
              练习收藏单选 ({favList.filter(x => x.kind === 'mcq').length} 题)
            </button>
          )}

          <div className="chip-scroll mt-8">
            <button
              className={`filter-chip ${chFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => setChFilter('all')}
            >
              全部章节
            </button>
            {bank.chapters.map(ch => (
              <button
                key={ch.id}
                className={`filter-chip ${chFilter === ch.id ? 'is-active' : ''}`}
                onClick={() => setChFilter(ch.id)}
              >
                {ch.name}
              </button>
            ))}
          </div>

          <div className="wb-list">
            {(subTab === 'wrong' ? wrongList : favList).length === 0 ? (
              <div className="empty-box">
                <div className="empty-title">
                  {subTab === 'wrong' ? '暂无待复习错题' : '还没有收藏内容'}
                </div>
                <div className="empty-sub">
                  {subTab === 'wrong'
                    ? '做错的单选题或图卡中自评「忘了/模糊」的项目会收录到这里'
                    : '在刷题或速览中点击星标即可收藏重点题与系统图'}
                </div>
              </div>
            ) : (
              (subTab === 'wrong' ? wrongList : favList).map(it => {
                const rec = state.records[it.id];
                return (
                  <div key={it.id} className="card wb-item">
                    <div className="wb-item-top">
                      <div className="ov-badges">
                        <span className="paper-badge">
                          {it.kind === 'mcq' ? it.chapterName : it.kind === 'diagram' ? '系统图' : '简答题'}
                        </span>
                        {subTab === 'wrong' && (
                          <span className="wrong-badge">
                            错 {rec?.wrongCount || 1} 次
                            {state.settings.wrongRule === '2' && rec?.streak > 0
                              ? ` · 连对 ${rec.streak}/2`
                              : ''}
                          </span>
                        )}
                      </div>
                      <div className="ov-head-actions">
                        {subTab === 'wrong' ? (
                          <button className="mini-btn" onClick={() => onRemoveWrong(it.id)}>
                            移出
                          </button>
                        ) : (
                          <button className="icon-btn-sm" onClick={() => onToggleFav(it.id)}>
                            <IconStar filled />
                          </button>
                        )}
                        <button
                          className="mini-btn mini-btn-primary"
                          onClick={() => handleOpenItem(it, subTab === 'wrong' ? wrongList : favList)}
                        >
                          去重练
                        </button>
                      </div>
                    </div>
                    <div className="wb-stem">{renderCardTitle(it)}</div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {subTab === 'settings' && (
        <div className="mt-12">
          <div className="card settings-card">
            <div className="setting-row">
              <div>
                <div className="setting-title">夜间深色模式</div>
                <div className="setting-sub">自动适配系统栏颜色，工程系统图保持白底清晰显示</div>
              </div>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={state.settings.theme === 'dark'}
                  onChange={e => onUpdateSettings({ theme: e.target.checked ? 'dark' : 'light' })}
                />
                <span className="slider" />
              </label>
            </div>

            <div className="setting-divider" />

            <div className="setting-col">
              <div className="setting-title">阅读字号</div>
              <div className="seg-row mt-8">
                {[
                  { k: 'sm', label: '小' },
                  { k: 'md', label: '标准' },
                  { k: 'lg', label: '大' },
                  { k: 'xl', label: '特大' }
                ].map(f => (
                  <button
                    key={f.k}
                    className={`seg-btn ${state.settings.fontSize === f.k ? 'is-active' : ''}`}
                    onClick={() => onUpdateSettings({ fontSize: f.k })}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="setting-divider" />

            <div className="setting-row">
              <div>
                <div className="setting-title">答对单选自动下一题</div>
                <div className="setting-sub">点选正确选项后短暂延时自动跳转下一题</div>
              </div>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={!!state.settings.autoNext}
                  onChange={e => onUpdateSettings({ autoNext: e.target.checked })}
                />
                <span className="slider" />
              </label>
            </div>
          </div>

          <div className="card settings-card mt-12">
            <div className="setting-row">
              <div>
                <div className="setting-title">手写演算草稿 ({drawingCount} 页)</div>
                <div className="setting-sub">记录在每道计算题和画图简答题上的笔画</div>
              </div>
              <button
                className="mini-btn"
                disabled={drawingCount === 0}
                onClick={() => {
                  onClearDrawings();
                  notify('已清空手写演算草稿');
                }}
              >
                清理草稿
              </button>
            </div>
          </div>

          <div className="card settings-card mt-12">
            <div className="setting-title mb-8">学习进度备份与恢复</div>
            <div className="backup-btns">
              <button className="btn-primary" onClick={handleExport}>
                导出 JSON 备份
              </button>
              <button
                className="btn-secondary"
                onClick={() => setExportModalText(JSON.stringify(state, null, 2))}
              >
                查看/复制 JSON
              </button>
              <button className="btn-secondary" onClick={() => fileRef.current?.click()}>
                从文件导入
              </button>
              <button className="btn-secondary" onClick={() => setPasteOpen(true)}>
                粘贴 JSON 恢复
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json,text/plain"
              style={{ display: 'none' }}
              onChange={handleFileImport}
            />
            <div className="setting-divider" />
            <button
              className="btn-danger-outline btn-block"
              onClick={() => setConfirmReset(true)}
            >
              清空全部学习记录
            </button>
          </div>
        </div>
      )}

      <Modal
        open={pasteOpen}
        onClose={() => setPasteOpen(false)}
        title="粘贴 JSON 备份恢复"
        footer={
          <button className="btn-primary btn-block" onClick={handlePasteImport}>
            确认导入恢复
          </button>
        }
      >
        <textarea
          className="draft-textarea"
          rows={8}
          value={pasteText}
          onChange={e => setPasteText(e.target.value)}
          placeholder="请粘贴之前导出的 JSON 备份内容..."
        />
      </Modal>

      <Modal
        open={!!exportModalText}
        onClose={() => setExportModalText('')}
        title="当前进度 JSON"
        footer={
          <button
            className="btn-primary btn-block"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(exportModalText);
                notify('已复制到剪贴板');
              } catch {
                notify('请手动长按全选复制');
              }
            }}
          >
            一键复制
          </button>
        }
      >
        <textarea className="draft-textarea" rows={8} readOnly value={exportModalText} />
      </Modal>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="确认清空全部记录？"
        footer={
          <div className="modal-btn-pair">
            <button className="btn-secondary" onClick={() => setConfirmReset(false)}>
              取消
            </button>
            <button
              className="btn-danger"
              onClick={() => {
                onResetAll();
                setConfirmReset(false);
                notify('已重置全部学习数据');
              }}
            >
              确认清空
            </button>
          </div>
        }
      >
        <p className="confirm-text">
          清空后刷题记录、错题本、收藏、记忆排期与手写画图草稿都会重置，建议先导出一次备份。
        </p>
      </Modal>
    </div>
  );
}
