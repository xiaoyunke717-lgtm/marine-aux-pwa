import React, { useMemo, useRef, useState } from 'react';
import { IconGrid, IconSearch, IconStar } from '../components/Icons';
import Modal from '../components/Modal';

function HighlightText({ text, query }) {
  if (!text) return null;
  const q = query.trim();
  if (!q) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = String(text).split(new RegExp(`(${escaped})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark key={i} className="search-hl">
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

export default function OverviewView({
  bank,
  state,
  onToggleFav,
  onStartPractice,
  onOpenAnswerGrid,
  onPreviewImage,
  onOpenDeckItem
}) {
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all'); // 'all' | ch1..ch7 | 'diagrams' | 'short'
  const [scopeFilter, setScopeFilter] = useState('all'); // 'all' | 'wrong' | 'fav'
  const [showAllAnswers, setShowAllAnswers] = useState(true);
  const [expandedMap, setExpandedMap] = useState({});
  const [jumpOpen, setJumpOpen] = useState(false);

  const listBodyRef = useRef(null);
  const itemRefs = useRef({});

  const qLower = query.trim().toLowerCase();

  const filteredMcq = useMemo(() => {
    if (catFilter === 'diagrams' || catFilter === 'short') return [];
    return bank.mcq.filter(q => {
      if (catFilter !== 'all' && q.chapterId !== catFilter) return false;
      if (scopeFilter === 'wrong' && !state.wrongIds.includes(q.id)) return false;
      if (scopeFilter === 'fav' && !state.favorites.includes(q.id)) return false;
      if (!qLower) return true;
      if (String(q.no) === qLower) return true;
      const hay = [q.no, q.chapterName, q.stem, q.tip || '', ...q.options.map(o => `${o.key}.${o.text}`)].join(' ').toLowerCase();
      return hay.includes(qLower);
    });
  }, [bank.mcq, catFilter, scopeFilter, qLower, state.wrongIds, state.favorites]);

  const filteredDiagrams = useMemo(() => {
    if (catFilter !== 'all' && catFilter !== 'diagrams') return [];
    return bank.diagrams.filter(d => {
      if (scopeFilter === 'wrong' && !state.wrongIds.includes(d.id)) return false;
      if (scopeFilter === 'fav' && !state.favorites.includes(d.id)) return false;
      if (!qLower) return true;
      const hay = [d.title, d.category, d.summary, ...d.components, ...d.examPoints].join(' ').toLowerCase();
      return hay.includes(qLower);
    });
  }, [bank.diagrams, catFilter, scopeFilter, qLower, state.wrongIds, state.favorites]);

  const filteredShort = useMemo(() => {
    if (catFilter !== 'all' && catFilter !== 'short') return [];
    return bank.shortAnswers.filter(s => {
      if (scopeFilter === 'wrong' && !state.wrongIds.includes(s.id)) return false;
      if (scopeFilter === 'fav' && !state.favorites.includes(s.id)) return false;
      if (!qLower) return true;
      const hay = [s.no, s.stem, s.answer].join(' ').toLowerCase();
      return hay.includes(qLower);
    });
  }, [bank.shortAnswers, catFilter, scopeFilter, qLower, state.wrongIds, state.favorites]);

  const totalCount = filteredMcq.length + filteredDiagrams.length + filteredShort.length;

  const isVisible = id => (expandedMap[id] !== undefined ? expandedMap[id] : showAllAnswers);
  const toggleItem = id => setExpandedMap(prev => ({ ...prev, [id]: !isVisible(id) }));

  const handleGlobalToggle = () => {
    setShowAllAnswers(v => !v);
    setExpandedMap({});
  };

  const scrollToTop = () => {
    listBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const jumpToMcqNo = no => {
    setCatFilter('all');
    setScopeFilter('all');
    setQuery('');
    setJumpOpen(false);
    setTimeout(() => {
      const el = itemRefs.current[`m${String(no).padStart(3, '0')}`];
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  return (
    <div className="page-scroll overview-page">
      <div className="overview-sticky-top">
        <div className="overview-title-row">
          <div>
            <h1 className="page-h1">题目速览</h1>
            <p className="page-sub">共匹配 {totalCount} 项</p>
          </div>
          <button className="mini-btn" onClick={() => setJumpOpen(true)}>
            <IconGrid /> 跳题
          </button>
        </div>

        <div className="search-box">
          <IconSearch />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="输入题号(如 158)或关键词搜索全库..."
          />
          {query && (
            <button className="search-clear" onClick={() => setQuery('')}>
              ✕
            </button>
          )}
        </div>

        <div className="chip-scroll">
          {[
            { k: 'all', label: '全部状态' },
            { k: 'wrong', label: `错题 (${state.wrongIds.length})` },
            { k: 'fav', label: `收藏 (${state.favorites.length})` }
          ].map(s => (
            <button
              key={s.k}
              className={`filter-chip ${scopeFilter === s.k ? 'is-active' : ''}`}
              onClick={() => setScopeFilter(s.k)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="chip-scroll">
          <button
            className={`filter-chip ${catFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => setCatFilter('all')}
          >
            全部内容
          </button>
          {bank.chapters.map(ch => (
            <button
              key={ch.id}
              className={`filter-chip ${catFilter === ch.id ? 'is-active' : ''}`}
              onClick={() => setCatFilter(ch.id)}
            >
              {ch.name}
            </button>
          ))}
          <button
            className={`filter-chip ${catFilter === 'diagrams' ? 'is-active' : ''}`}
            onClick={() => setCatFilter('diagrams')}
          >
            系统图(7)
          </button>
          <button
            className={`filter-chip ${catFilter === 'short' ? 'is-active' : ''}`}
            onClick={() => setCatFilter('short')}
          >
            简答题(10)
          </button>
        </div>
      </div>

      <div className="overview-body" ref={listBodyRef}>
        {totalCount === 0 && (
          <div className="empty-box">
            <div className="empty-title">没有匹配的题目</div>
            <div className="empty-sub">换个关键词或筛选条件试试</div>
          </div>
        )}

        {/* MCQs */}
        {filteredMcq.length > 0 && (
          <section className="overview-section">
            <div className="overview-sec-header">
              <span>一、单选题</span>
              <span className="sec-count">{filteredMcq.length} 题</span>
            </div>
            {filteredMcq.map((q, idx) => {
              const showAns = isVisible(q.id);
              const isFav = state.favorites.includes(q.id);
              const isWrong = state.wrongIds.includes(q.id);
              return (
                <div
                  key={q.id}
                  ref={el => {
                    itemRefs.current[q.id] = el;
                  }}
                  className="card ov-card"
                >
                  <div className="ov-card-head">
                    <div className="ov-badges">
                      <span className="ov-idx">Q{String(q.no).padStart(3, '0')}</span>
                      <span className="paper-badge">{q.chapterName}</span>
                      {isWrong && <span className="wrong-badge">待巩固</span>}
                    </div>
                    <div className="ov-head-actions">
                      <button className="icon-btn-sm" onClick={() => onToggleFav(q.id)} aria-label="收藏">
                        <IconStar filled={isFav} />
                      </button>
                      <button
                        className="mini-btn mini-btn-primary"
                        onClick={() =>
                          onStartPractice({
                            modeKey: `ov_${catFilter}`,
                            title: `速览练习`,
                            questionIds: filteredMcq.map(x => x.id),
                            initialIndex: idx
                          })
                        }
                      >
                        练习
                      </button>
                    </div>
                  </div>
                  <div className="ov-stem">
                    <HighlightText text={q.stem} query={query} />
                  </div>
                  <div className="ov-options">
                    {q.options.map(o => (
                      <div
                        key={o.key}
                        className={`ov-opt ${showAns && o.key === q.answer ? 'is-ans' : ''}`}
                      >
                        <span className="ov-opt-key">{o.key}.</span>
                        <span>
                          <HighlightText text={o.text} query={query} />
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="ov-ans-bar">
                    <button className="text-link-btn" onClick={() => toggleItem(q.id)}>
                      {showAns ? '收起答案 ▲' : '显示答案 ▼'}
                    </button>
                  </div>
                  {showAns && (
                    <div className="ans-box">
                      <div className="ans-row">
                        <span className="ans-label">参考答案：</span>
                        <strong className="text-ok">{q.answer}</strong>
                      </div>
                      {q.tip && (
                        <div className="exp-text">
                          <strong>考点提示：</strong>
                          <HighlightText text={q.tip} query={query} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}

        {/* Diagrams */}
        {filteredDiagrams.length > 0 && (
          <section className="overview-section">
            <div className="overview-sec-header">
              <span>二、系统原理图图鉴</span>
              <span className="sec-count">{filteredDiagrams.length} 张</span>
            </div>
            {filteredDiagrams.map(d => {
              const showAns = isVisible(d.id);
              return (
                <div key={d.id} className="card ov-card">
                  <div className="ov-card-head">
                    <div className="ov-badges">
                      <span className="type-pill">系统图</span>
                      <span className="paper-badge">{d.category}</span>
                    </div>
                    <button
                      className="mini-btn mini-btn-primary"
                      onClick={() => onOpenDeckItem(d.id)}
                    >
                      去精学
                    </button>
                  </div>
                  <div className="ov-coding-title">
                    <HighlightText text={d.title} query={query} />
                  </div>
                  <div
                    className="diagram-paper-thumb"
                    onClick={() => onPreviewImage(d.image, d.title)}
                  >
                    <img src={d.image} alt={d.title} loading="lazy" />
                    <span className="zoom-badge">点击放大看清编号</span>
                  </div>
                  <div className="ov-ans-bar">
                    <button className="text-link-btn" onClick={() => toggleItem(d.id)}>
                      {showAns ? '收起识图要点 ▲' : '展开识图要点 ▼'}
                    </button>
                  </div>
                  {showAns && (
                    <div className="ans-box">
                      <div className="ans-multiline">
                        <HighlightText text={d.summary} query={query} />
                      </div>
                      <ul className="comp-list">
                        {d.components.map((c, ci) => (
                          <li key={ci}>
                            <HighlightText text={c} query={query} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}

        {/* Short Answers */}
        {filteredShort.length > 0 && (
          <section className="overview-section">
            <div className="overview-sec-header">
              <span>三、简答题与画图计算</span>
              <span className="sec-count">{filteredShort.length} 题</span>
            </div>
            {filteredShort.map(s => {
              const showAns = isVisible(s.id);
              return (
                <div key={s.id} className="card ov-card">
                  <div className="ov-card-head">
                    <div className="ov-badges">
                      <span className="ov-idx">简答 #{s.no}</span>
                      <span className="paper-badge">{s.points} 分</span>
                    </div>
                    <button
                      className="mini-btn mini-btn-primary"
                      onClick={() => onOpenDeckItem(s.id)}
                    >
                      去练/画图
                    </button>
                  </div>
                  <div className="ov-stem">
                    <HighlightText text={s.stem} query={query} />
                  </div>
                  {s.stemImage && (
                    <div
                      className="diagram-paper-thumb"
                      onClick={() => onPreviewImage(s.stemImage, `简答 #${s.no} 配图`)}
                    >
                      <img src={s.stemImage} alt="题干配图" loading="lazy" />
                      <span className="zoom-badge">点击放大</span>
                    </div>
                  )}
                  <div className="ov-ans-bar">
                    <button className="text-link-btn" onClick={() => toggleItem(s.id)}>
                      {showAns ? '收起参考答案 ▲' : '展开参考答案 ▼'}
                    </button>
                  </div>
                  {showAns && (
                    <div className="ans-box">
                      {s.answerImage && (
                        <div
                          className="diagram-paper-thumb mb-8"
                          onClick={() => onPreviewImage(s.answerImage, `简答 #${s.no} 答案曲线图`)}
                        >
                          <img src={s.answerImage} alt="答案附图" loading="lazy" />
                          <span className="zoom-badge">点击放大</span>
                        </div>
                      )}
                      <div className="ans-multiline">
                        <HighlightText text={s.answer} query={query} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}
      </div>

      {/* Bottom Quick Bar (inspired by 算法小练 v2read) */}
      <div className="overview-float-bar">
        <button className="float-bar-btn" onClick={scrollToTop}>
          ↑ 顶部
        </button>
        <button className="float-bar-btn" onClick={onOpenAnswerGrid}>
          答案速查
        </button>
        <button className="float-bar-btn is-primary" onClick={handleGlobalToggle}>
          {showAllAnswers ? '隐藏全部答案' : '显示全部答案'}
        </button>
      </div>

      {/* Quick Jump Modal */}
      <Modal open={jumpOpen} onClose={() => setJumpOpen(false)} title="快速跳题">
        <div className="jump-chapters">
          {bank.chapters.map(ch => (
            <button
              key={ch.id}
              className="jump-ch-btn"
              onClick={() => jumpToMcqNo(ch.start)}
            >
              <strong>{ch.name}</strong>
              <span>第 {ch.start}–{ch.end} 题</span>
            </button>
          ))}
        </div>
        <div className="sheet-grid mt-12">
          {Array.from({ length: 40 }, (_, i) => i * 10 + 1).map(n => (
            <button key={n} className="sheet-cell" onClick={() => jumpToMcqNo(n)}>
              {n}
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}
