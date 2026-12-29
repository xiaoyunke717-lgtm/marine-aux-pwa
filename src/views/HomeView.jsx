import React, { useState } from 'react';
import { getPlatformHint, isStandalonePwa } from '../utils/pwa';
import { IconClock } from '../components/Icons';
import Modal from '../components/Modal';

export default function HomeView({
  bank,
  state,
  onStartPractice,
  onStartExam,
  onGoOverview,
  onOpenAnswerGrid,
  onOpenDeckReview
}) {
  const [chapterModal, setChapterModal] = useState(null);
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [examCount, setExamCount] = useState(50);
  const [examDurationMin, setExamDurationMin] = useState(45);
  const [tipDismissed, setTipDismissed] = useState(() => {
    try {
      return localStorage.getItem('marine_pwa_tip_dismissed') === '1';
    } catch {
      return false;
    }
  });

  const showPwaTip = !tipDismissed && !isStandalonePwa();
  const platformHint = getPlatformHint();
  const dismissTip = () => {
    setTipDismissed(true);
    try {
      localStorage.setItem('marine_pwa_tip_dismissed', '1');
    } catch {
      // ignore
    }
  };

  const totalMcq = bank.mcq.length;
  const doneMcq = bank.mcq.filter(q => !!state.records[q.id]).length;
  const masteredMcq = bank.mcq.filter(q => state.records[q.id]?.status === 'correct').length;
  const wrongCount = state.wrongIds.length;
  const pct = totalMcq > 0 ? Math.round((doneMcq / totalMcq) * 100) : 0;

  const totalCards = bank.diagrams.length + bank.shortAnswers.length;
  const reviewedCards =
    bank.diagrams.filter(d => !!state.reviews[d.id]).length +
    bank.shortAnswers.filter(s => !!state.reviews[s.id]).length;

  const today = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  })();
  const todayDone = Object.values(state.records).filter(r => r?.day === today).length;

  const lastSessionValid =
    state.lastSession &&
    Array.isArray(state.lastSession.questionIds) &&
    state.lastSession.questionIds.length > 0;

  const getChapterStats = ch => {
    const qs = bank.mcq.filter(q => q.chapterId === ch.id);
    const mastered = qs.filter(q => state.records[q.id]?.status === 'correct').length;
    return { total: qs.length, mastered };
  };

  const launchChapter = mode => {
    if (!chapterModal) return;
    const qs = bank.mcq.filter(q => q.chapterId === chapterModal.id);
    let ids = qs.map(q => q.id);
    if (mode === 'unseen') {
      ids = ids.filter(id => !state.records[id]);
      if (ids.length === 0) ids = qs.map(q => q.id);
    } else if (mode === 'random') {
      ids = [...ids].sort(() => Math.random() - 0.5);
    }
    const suffix = mode === 'random' ? '·随机' : mode === 'unseen' ? '·未做' : mode === 'recite' ? '·背题' : '';
    const title = `${chapterModal.name}${suffix}`;
    const key = `ch_${chapterModal.id}_${mode}`;
    setChapterModal(null);
    onStartPractice({
      modeKey: key,
      title,
      questionIds: ids,
      initialIndex: 0,
      recite: mode === 'recite'
    });
  };

  const launchRandomTen = () => {
    const ids = [...bank.mcq]
      .sort(() => Math.random() - 0.5)
      .slice(0, 10)
      .map(q => q.id);
    onStartPractice({
      modeKey: 'mix_10',
      title: '随机 10 题快练',
      questionIds: ids,
      initialIndex: 0
    });
  };

  const launchMockExam = () => {
    // Stratified sampling across the 7 chapters proportional to chapter sizes
    const selected = [];
    const total = bank.mcq.length;
    for (const ch of bank.chapters) {
      const pool = bank.mcq.filter(q => q.chapterId === ch.id).map(q => q.id);
      const target = Math.max(1, Math.round((ch.count / total) * examCount));
      const shuffled = [...pool].sort(() => Math.random() - 0.5);
      selected.push(...shuffled.slice(0, Math.min(target, shuffled.length)));
    }
    // Adjust to exact examCount
    const usedSet = new Set(selected);
    const remaining = bank.mcq.map(q => q.id).filter(id => !usedSet.has(id)).sort(() => Math.random() - 0.5);
    while (selected.length < examCount && remaining.length > 0) {
      selected.push(remaining.pop());
    }
    const finalIds = selected.slice(0, examCount).sort((a, b) => a.localeCompare(b));
    setExamModalOpen(false);
    onStartExam({
      title: `辅机模拟考 (${examCount}题)`,
      questionIds: finalIds,
      durationSec: examDurationMin * 60
    });
  };

  return (
    <div className="page-scroll">
      <div className="page-header-row">
        <div>
          <h1 className="page-h1">船舶辅机</h1>
          <p className="page-sub">400 单选 · 7 张系统图 · 10 简答 · 今日已练 {todayDone} 题</p>
        </div>
      </div>

      {showPwaTip && (
        <div className="pwa-tip-card">
          <div className="pwa-tip-body">
            <div className="pwa-tip-title">安装到手机桌面，断网随时刷</div>
            <div className="pwa-tip-desc">
              {platformHint === 'ios'
                ? 'iPhone 请用 Safari 点底部分享 ⬆ →「添加到主屏幕」，免签名永久使用。'
                : platformHint === 'harmony'
                  ? '鸿蒙浏览器点菜单 →「添加到桌面」，400 题与 13 张高清系统图离线可用。'
                  : '浏览器菜单 →「添加到主屏幕 / 安装应用」，即可生成独立桌面图标。'}
            </div>
          </div>
          <button className="pwa-tip-close" onClick={dismissTip} aria-label="关闭提示">
            ✕
          </button>
        </div>
      )}

      {/* Deep-Sea Hero Progress Card (inspired by 算法小练) */}
      <div className="marine-hero">
        <div className="hero-top-line">
          <span>单选总进度 <strong>{pct}%</strong></span>
          <span className="hero-chip">图卡 {reviewedCards}/{totalCards}</span>
        </div>
        <div className="hero-score">
          {doneMcq} <small>/ {totalMcq} 题</small>
        </div>
        <div className="hero-stats-row">
          <span><i className="dot-ok" />已掌握 {masteredMcq}</span>
          <span><i className="dot-warn" />错题 {wrongCount}</span>
        </div>
        <div className="hero-btn-pair">
          {lastSessionValid ? (
            <button
              className="btn-sea-bright"
              onClick={() =>
                onStartPractice({
                  ...state.lastSession,
                  initialIndex: Math.min(state.lastSession.index || 0, state.lastSession.questionIds.length - 1)
                })
              }
            >
              继续：{state.lastSession.title} →
            </button>
          ) : (
            <button
              className="btn-sea-bright"
              onClick={() =>
                onStartPractice({
                  modeKey: 'all_seq',
                  title: '全库顺序练习',
                  questionIds: bank.mcq.map(q => q.id),
                  initialIndex: 0
                })
              }
            >
              开始顺序刷题 →
            </button>
          )}
          <button className="btn-sea-glass" onClick={launchRandomTen}>
            随机 10 题
          </button>
        </div>
      </div>

      {/* Pastel Dual Quick Links (from 算法小练) */}
      <div className="quick-pair">
        <button className="quick-tile tile-mint" onClick={onGoOverview}>
          <span className="qt-title">题目速览</span>
          <span className="qt-sub">全库搜索与阅览 →</span>
        </button>
        <button className="quick-tile tile-sky" onClick={onOpenAnswerGrid}>
          <span className="qt-title">答案速查</span>
          <span className="qt-sub">400 题一键核对 →</span>
        </button>
      </div>

      {/* Mock Exam + Diagram Deck Entry */}
      <div className="card-pair-col">
        <div className="card banner-card" onClick={() => setExamModalOpen(true)}>
          <div className="banner-left">
            <div className="banner-icon icon-amber">
              <IconClock />
            </div>
            <div>
              <div className="card-title">按章权重限时模拟考</div>
              <div className="card-desc">
                {state.examHistory.length > 0
                  ? `最近模考：${state.examHistory[0].score} 分（${state.examHistory[0].correct}/${state.examHistory[0].total}）`
                  : '支持 40/50/100 题组卷，交卷自动算分与分章诊断'}
              </div>
            </div>
          </div>
          <span className="pill-action">组卷</span>
        </div>

        <div className="card banner-card" onClick={onOpenDeckReview}>
          <div className="banner-left">
            <div className="banner-icon icon-teal">图</div>
            <div>
              <div className="card-title">7 张系统图鉴 & 10 道简答画图卡</div>
              <div className="card-desc">高清缩放看图 + 点阵手写画图板 + 间隔记忆复习</div>
            </div>
          </div>
          <span className="pill-action">复习</span>
        </div>
      </div>

      {/* 7 Chapters Grid */}
      <div className="section-title-row">
        <h2 className="section-title">7 大章节专项刷题</h2>
        <span className="section-hint">共 {totalMcq} 题</span>
      </div>
      <div className="chapter-grid">
        {bank.chapters.map((ch, idx) => {
          const st = getChapterStats(ch);
          const chPct = Math.round((st.mastered / st.total) * 100);
          return (
            <button
              key={ch.id}
              className="chapter-card"
              onClick={() => setChapterModal(ch)}
            >
              <div className="ch-top">
                <span className="ch-badge">第 {idx + 1} 章</span>
                <span className="ch-range">{ch.start}~{ch.end}</span>
              </div>
              <div className="ch-name">{ch.name}</div>
              <div className="ch-desc">{ch.desc}</div>
              <div className="ch-foot">
                <span>掌握 {st.mastered}/{st.total}</span>
              </div>
              <div className="mini-bar">
                <div className="mini-bar-fill" style={{ width: `${chPct}%` }} />
              </div>
            </button>
          );
        })}
      </div>

      {/* Chapter Launch Modal */}
      <Modal
        open={!!chapterModal}
        onClose={() => setChapterModal(null)}
        title={chapterModal ? `${chapterModal.name}（${chapterModal.count} 题）` : ''}
      >
        <div className="mode-btn-list">
          <button className="mode-btn" onClick={() => launchChapter('seq')}>
            <div>
              <div className="mode-btn-title">顺序刷题</div>
              <div className="mode-btn-sub">按第 {chapterModal?.start}–{chapterModal?.end} 题顺序练</div>
            </div>
            <span>→</span>
          </button>
          <button className="mode-btn" onClick={() => launchChapter('random')}>
            <div>
              <div className="mode-btn-title">随机乱序刷题</div>
              <div className="mode-btn-sub">打乱顺序考察真实掌握程度</div>
            </div>
            <span>→</span>
          </button>
          <button className="mode-btn" onClick={() => launchChapter('unseen')}>
            <div>
              <div className="mode-btn-title">仅刷未做题目</div>
              <div className="mode-btn-sub">跳过已经练过的题目</div>
            </div>
            <span>→</span>
          </button>
          <button className="mode-btn" onClick={() => launchChapter('recite')}>
            <div>
              <div className="mode-btn-title">背题模式</div>
              <div className="mode-btn-sub">直接高亮正确选项与提示要点</div>
            </div>
            <span>→</span>
          </button>
        </div>
      </Modal>

      {/* Mock Exam Config Modal */}
      <Modal
        open={examModalOpen}
        onClose={() => setExamModalOpen(false)}
        title="配置《船舶辅机》模拟考"
        footer={
          <button className="btn-primary btn-block" onClick={launchMockExam}>
            立即开始考试
          </button>
        }
      >
        <div className="form-group">
          <label className="form-label">抽题题量（按 7 大章节比例加权抽题）</label>
          <div className="seg-row">
            {[40, 50, 100].map(n => (
              <button
                key={n}
                className={`seg-btn ${examCount === n ? 'is-active' : ''}`}
                onClick={() => setExamCount(n)}
              >
                {n} 题
              </button>
            ))}
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">考试时长</label>
          <div className="seg-row">
            {[30, 45, 60].map(m => (
              <button
                key={m}
                className={`seg-btn ${examDurationMin === m ? 'is-active' : ''}`}
                onClick={() => setExamDurationMin(m)}
              >
                {m} 分钟
              </button>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
