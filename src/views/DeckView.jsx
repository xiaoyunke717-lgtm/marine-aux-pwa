import React, { useMemo, useState } from 'react';
import { formatDueLabel } from '../utils/storage';
import { IconBack, IconPen, IconStar } from '../components/Icons';

export default function DeckView({
  bank,
  state,
  initialCardId = null,
  onClearInitialCard,
  onRateCard,
  onToggleFav,
  onPreviewImage,
  onOpenSketch
}) {
  const [subTab, setSubTab] = useState('diagrams'); // 'diagrams' | 'short'
  const [studyQueue, setStudyQueue] = useState(() =>
    initialCardId ? [initialCardId] : null
  );
  const [studyIdx, setStudyIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const allCards = useMemo(() => {
    return [
      ...bank.diagrams.map(d => ({ ...d, kind: 'diagram' })),
      ...bank.shortAnswers.map(s => ({ ...s, kind: 'short' }))
    ];
  }, [bank]);

  const cardMap = useMemo(() => {
    const m = new Map();
    allCards.forEach(c => m.set(c.id, c));
    return m;
  }, [allCards]);

  // Keep synced when jumped from Home or Overview
  React.useEffect(() => {
    if (initialCardId && cardMap.has(initialCardId)) {
      setStudyQueue([initialCardId]);
      setStudyIdx(0);
      setRevealed(false);
      onClearInitialCard?.();
    }
  }, [initialCardId]);

  const now = Date.now();
  const dueCards = allCards.filter(c => {
    const rev = state.reviews[c.id];
    return rev && rev.due <= now;
  });
  const unseenCards = allCards.filter(c => !state.reviews[c.id]);
  const reviewedCount = allCards.length - unseenCards.length;

  const startSmartReview = () => {
    const scheduledLater = allCards
      .filter(c => state.reviews[c.id] && state.reviews[c.id].due > now)
      .sort((a, b) => state.reviews[a.id].due - state.reviews[b.id].due);
    const queue = [...dueCards, ...unseenCards, ...scheduledLater].map(c => c.id);
    setStudyQueue(queue);
    setStudyIdx(0);
    setRevealed(false);
  };

  const openSingleCard = (id, listIds) => {
    const idx = Math.max(0, listIds.indexOf(id));
    setStudyQueue(listIds);
    setStudyIdx(idx);
    setRevealed(false);
  };

  // --- Card Study Detail Mode ---
  if (studyQueue && studyQueue.length > 0) {
    const curId = studyQueue[studyIdx];
    const card = cardMap.get(curId);
    if (!card) {
      setStudyQueue(null);
      return null;
    }
    const isFav = state.favorites.includes(card.id);
    const drawKey = `card_${card.id}`;
    const hasSketch = (state.drawings[drawKey]?.lines?.length || 0) > 0;
    const rev = state.reviews[card.id];

    const handleRate = grade => {
      onRateCard(card.id, grade);
      if (studyIdx < studyQueue.length - 1) {
        setStudyIdx(i => i + 1);
        setRevealed(false);
      } else {
        setStudyQueue(null);
      }
    };

    return (
      <div className="practice-shell">
        <div className="practice-topbar">
          <button className="icon-btn" onClick={() => setStudyQueue(null)} aria-label="返回">
            <IconBack />
          </button>
          <div className="practice-title-wrap">
            <div className="practice-title">
              {card.kind === 'diagram' ? card.title : `简答 #${card.no} (${card.points}分)`}
            </div>
            <div className="practice-counter">
              {studyIdx + 1} / {studyQueue.length} · {rev ? `当前排期：${formatDueLabel(rev.due)}` : '新卡'}
            </div>
          </div>
          <div className="practice-actions">
            <button
              className={`toggle-pill ${hasSketch ? 'is-on' : ''}`}
              onClick={() =>
                onOpenSketch(
                  drawKey,
                  card.kind === 'diagram' ? `${card.title}（识图手写标注）` : card.stem
                )
              }
            >
              <IconPen /> {hasSketch ? '草稿' : '画板'}
            </button>
            <button className="icon-btn" onClick={() => onToggleFav(card.id)} aria-label="收藏">
              <IconStar filled={isFav} />
            </button>
          </div>
        </div>

        <div className="practice-body">
          <div className="card q-card">
            {card.kind === 'diagram' ? (
              <>
                <div className="q-meta-row">
                  <span className="type-pill">系统原理图</span>
                  <span className="paper-badge">{card.category}</span>
                </div>
                <div className="ov-coding-title">{card.title}</div>
                <div
                  className="diagram-paper-thumb mt-8"
                  onClick={() => onPreviewImage(card.image, card.title)}
                >
                  <img src={card.image} alt={card.title} />
                  <span className="zoom-badge">点击全屏放大查看细节编号</span>
                </div>
                {!revealed && (
                  <div className="deck-prompt-hint">
                    先对照系统图默想各个编号名称及工作流向（可点右上角「画板」标注），再展开核对。
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="q-meta-row">
                  <span className="type-pill">简答题 · {card.points} 分</span>
                  {card.needSketch && <span className="paper-badge">建议画图/演算</span>}
                </div>
                <div className="q-stem">{card.stem}</div>
                {card.stemImage && (
                  <div
                    className="diagram-paper-thumb"
                    onClick={() => onPreviewImage(card.stemImage, `简答 #${card.no} 原题图`)}
                  >
                    <img src={card.stemImage} alt="题干配图" />
                    <span className="zoom-badge">点击放大看数值与符号</span>
                  </div>
                )}
              </>
            )}

            <div className="deck-mid-actions">
              <button
                className="btn-secondary flex-1"
                onClick={() =>
                  onOpenSketch(
                    drawKey,
                    card.kind === 'diagram' ? `${card.title}（识图标注）` : card.stem
                  )
                }
              >
                <IconPen /> {hasSketch ? '继续我的画图/演算' : '打开手写画图板'}
              </button>
              {!revealed && (
                <button className="btn-primary flex-1" onClick={() => setRevealed(true)}>
                  {card.kind === 'diagram' ? '展开识图要点' : '查看参考答案'}
                </button>
              )}
            </div>

            {revealed && (
              <div className="ans-box mt-14">
                {card.kind === 'diagram' ? (
                  <>
                    <div className="ans-label">核心原理</div>
                    <div className="ans-multiline">{card.summary}</div>
                    <div className="ans-label mt-12">主要编号与部件作用</div>
                    <ul className="comp-list">
                      {card.components.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                    <div className="exp-text">
                      <strong>高频考法：</strong>
                      <ul className="comp-list">
                        {card.examPoints.map((ep, i) => (
                          <li key={i}>{ep}</li>
                        ))}
                      </ul>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="ans-label">参考答案</div>
                    {card.answerImage && (
                      <div
                        className="diagram-paper-thumb mt-8"
                        onClick={() => onPreviewImage(card.answerImage, `简答 #${card.no} 答案曲线图`)}
                      >
                        <img src={card.answerImage} alt="答案附图" />
                        <span className="zoom-badge">点击放大对比自己画的曲线</span>
                      </div>
                    )}
                    <div className="ans-multiline mt-8">{card.answer}</div>
                  </>
                )}

                {/* 4-Grade Spaced Repetition Rating (from 弦光物理) */}
                <div className="fsrs-prompt">根据刚才回忆准确度自评（自动排期下次复习）：</div>
                <div className="fsrs-grid">
                  <button className="fsrs-btn g1" onClick={() => handleRate(1)}>
                    <strong>忘了</strong>
                    <span>10 分钟后</span>
                  </button>
                  <button className="fsrs-btn g2" onClick={() => handleRate(2)}>
                    <strong>模糊</strong>
                    <span>1 天后</span>
                  </button>
                  <button className="fsrs-btn g3" onClick={() => handleRate(3)}>
                    <strong>记住</strong>
                    <span>3 天+</span>
                  </button>
                  <button className="fsrs-btn g4" onClick={() => handleRate(4)}>
                    <strong>熟练</strong>
                    <span>7 天+</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="practice-bottom">
          <button
            className="btn-secondary nav-btn"
            disabled={studyIdx === 0}
            onClick={() => {
              setStudyIdx(i => i - 1);
              setRevealed(false);
            }}
          >
            上一张
          </button>
          <span className="swipe-hint">展开后可按 4 档自评</span>
          <button
            className="btn-primary nav-btn"
            onClick={() => {
              if (studyIdx < studyQueue.length - 1) {
                setStudyIdx(i => i + 1);
                setRevealed(false);
              } else {
                setStudyQueue(null);
              }
            }}
          >
            {studyIdx < studyQueue.length - 1 ? '下一张' : '完成'}
          </button>
        </div>
      </div>
    );
  }

  // --- Deck Overview List ---
  const diagramIds = bank.diagrams.map(d => d.id);
  const shortIds = bank.shortAnswers.map(s => s.id);

  return (
    <div className="page-scroll">
      <div className="page-header-row">
        <div>
          <h1 className="page-h1">图鉴与记忆卡</h1>
          <p className="page-sub">7 张核心系统图 + 10 道简答画图题</p>
        </div>
      </div>

      {/* Spaced Repetition Summary Hero */}
      <div className="card deck-hero">
        <div className="deck-hero-metrics">
          <div>
            <strong className={dueCards.length > 0 ? 'text-warn' : ''}>{dueCards.length}</strong>
            <span>今日到期</span>
          </div>
          <div>
            <strong>{reviewedCount}</strong>
            <span>已练卡片</span>
          </div>
          <div>
            <strong>{unseenCards.length}</strong>
            <span>剩余新卡</span>
          </div>
        </div>
        <button className="btn-primary btn-block mt-12" onClick={startSmartReview}>
          {dueCards.length > 0
            ? `开始智能复习（优先 ${dueCards.length} 张到期卡）`
            : '开始智能记忆复习（共 17 张）'}
        </button>
      </div>

      <div className="seg-row mt-12">
        <button
          className={`seg-btn ${subTab === 'diagrams' ? 'is-active' : ''}`}
          onClick={() => setSubTab('diagrams')}
        >
          7 张系统原理图
        </button>
        <button
          className={`seg-btn ${subTab === 'short' ? 'is-active' : ''}`}
          onClick={() => setSubTab('short')}
        >
          10 道简答 / 画图题
        </button>
      </div>

      {subTab === 'diagrams' ? (
        <div className="wb-list">
          {bank.diagrams.map(d => {
            const rev = state.reviews[d.id];
            const hasSketch = (state.drawings[`card_${d.id}`]?.lines?.length || 0) > 0;
            return (
              <div
                key={d.id}
                className="card deck-item-card"
                onClick={() => openSingleCard(d.id, diagramIds)}
              >
                <img className="deck-mini-thumb" src={d.image} alt={d.title} loading="lazy" />
                <div className="deck-item-info">
                  <div className="ov-badges">
                    <span className="paper-badge">{d.category}</span>
                    <span className={`due-badge ${rev && rev.due <= now ? 'is-due' : ''}`}>
                      {rev ? formatDueLabel(rev.due, now) : '未练'}
                    </span>
                    {hasSketch && <span className="sketch-badge">有手稿</span>}
                  </div>
                  <div className="card-title mt-4">{d.title}</div>
                  <div className="card-desc">{d.components.length} 个核心部件解析</div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="wb-list">
          {bank.shortAnswers.map(s => {
            const rev = state.reviews[s.id];
            const hasSketch = (state.drawings[`card_${s.id}`]?.lines?.length || 0) > 0;
            return (
              <div
                key={s.id}
                className="card wb-item"
                onClick={() => openSingleCard(s.id, shortIds)}
              >
                <div className="wb-item-top">
                  <div className="ov-badges">
                    <span className="type-pill">简答 #{s.no}</span>
                    <span className="paper-badge">{s.points} 分</span>
                    {s.needSketch && <span className="paper-badge">画图/计算</span>}
                    {hasSketch && <span className="sketch-badge">有手稿</span>}
                  </div>
                  <span className={`due-badge ${rev && rev.due <= now ? 'is-due' : ''}`}>
                    {rev ? formatDueLabel(rev.due, now) : '未练'}
                  </span>
                </div>
                <div className="wb-stem">{s.stem}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
