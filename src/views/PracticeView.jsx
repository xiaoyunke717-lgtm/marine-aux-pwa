import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IconBack, IconCheck, IconClock, IconGrid, IconPen, IconStar, IconX } from '../components/Icons';
import Modal from '../components/Modal';

function formatTimer(sec) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function PracticeView({
  bank,
  session,
  state,
  onRecordAnswer,
  onToggleFav,
  onUpdateLastIndex,
  onFinishExam,
  onOpenSketch,
  onExit
}) {
  const isExam = !!session.isExam;
  const qMap = useMemo(() => {
    const m = new Map();
    bank.mcq.forEach(q => m.set(q.id, q));
    return m;
  }, [bank.mcq]);

  const questions = useMemo(
    () => session.questionIds.map(id => qMap.get(id)).filter(Boolean),
    [session.questionIds, qMap]
  );

  const [index, setIndex] = useState(session.initialIndex || 0);
  const [recite, setRecite] = useState(!!session.recite && !isExam);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(session.durationSec || 2700);
  const [paused, setPaused] = useState(false);
  const [examReport, setExamReport] = useState(null);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [reportFilter, setReportFilter] = useState('wrong');

  const autoNextRef = useRef(null);
  const touchRef = useRef(null);
  const currentQ = questions[index];

  useEffect(() => {
    if (!isExam) onUpdateLastIndex?.(index);
  }, [index, isExam]);

  useEffect(() => {
    return () => {
      if (autoNextRef.current) clearTimeout(autoNextRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isExam || examReport || paused) return;
    const t = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(t);
          submitExam(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [isExam, examReport, paused, answers]);

  const goTo = nextIdx => {
    if (autoNextRef.current) {
      clearTimeout(autoNextRef.current);
      autoNextRef.current = null;
    }
    if (nextIdx >= 0 && nextIdx < questions.length) setIndex(nextIdx);
  };

  const handleTouchStart = e => {
    if (e.target.closest('button, input, textarea')) {
      touchRef.current = null;
      return;
    }
    const t = e.touches[0];
    touchRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = e => {
    if (!touchRef.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchRef.current.x;
    const dy = t.clientY - touchRef.current.y;
    touchRef.current = null;
    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      if (dx < 0 && index < questions.length - 1) goTo(index + 1);
      else if (dx > 0 && index > 0) goTo(index - 1);
    }
  };

  const handleSelect = optKey => {
    if (!currentQ) return;
    const prev = answers[currentQ.id];
    if (!isExam && prev?.submitted) return;
    const isCorrect = optKey === currentQ.answer;
    setAnswers(a => ({ ...a, [currentQ.id]: { choice: optKey, submitted: !isExam } }));
    if (!isExam) {
      onRecordAnswer(currentQ.id, isCorrect, optKey);
      if (isCorrect && state.settings.autoNext && index < questions.length - 1) {
        autoNextRef.current = setTimeout(() => goTo(index + 1), 620);
      }
    }
  };

  const submitExam = (timeout = false) => {
    setConfirmSubmitOpen(false);
    let correct = 0;
    const byChapter = {};
    const details = [];

    for (const q of questions) {
      const a = answers[q.id];
      const ok = a?.choice === q.answer;
      if (ok) correct++;
      onRecordAnswer(q.id, ok, a?.choice || '未作答');

      if (!byChapter[q.chapterName]) byChapter[q.chapterName] = { total: 0, correct: 0 };
      byChapter[q.chapterName].total++;
      if (ok) byChapter[q.chapterName].correct++;

      details.push({ q, ok, choice: a?.choice || '未作答' });
    }

    const total = questions.length;
    const score = total > 0 ? Math.round((correct / total) * 100) : 0;
    const spentSec = Math.max(1, (session.durationSec || 2700) - (timeout ? 0 : timeLeft));
    const report = { title: session.title, total, correct, score, spentSec, byChapter, details };
    setExamReport(report);
    onFinishExam?.(report);
  };

  if (examReport) {
    const shown = reportFilter === 'wrong' ? examReport.details.filter(d => !d.ok) : examReport.details;
    return (
      <div className="practice-shell">
        <div className="practice-topbar">
          <button className="icon-btn" onClick={onExit}>
            <IconBack />
          </button>
          <span className="practice-title">模拟考成绩单</span>
          <span />
        </div>
        <div className="practice-body">
          <div className="card report-hero">
            <div className="report-score">{examReport.score}</div>
            <div className="report-score-sub">总分（百分制）</div>
            <div className="report-metrics">
              <div>
                <strong>{examReport.correct}/{examReport.total}</strong>
                <span>答对题数</span>
              </div>
              <div>
                <strong>{Math.round((examReport.correct / examReport.total) * 100)}%</strong>
                <span>正确率</span>
              </div>
              <div>
                <strong>{formatTimer(examReport.spentSec)}</strong>
                <span>用时</span>
              </div>
            </div>
            <div className="report-breakdown">
              {Object.entries(examReport.byChapter).map(([name, st]) => (
                <div key={name} className="bd-chip">
                  <span>{name}</span>
                  <strong>{st.correct}/{st.total}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="seg-row mt-12">
            <button
              className={`seg-btn ${reportFilter === 'wrong' ? 'is-active' : ''}`}
              onClick={() => setReportFilter('wrong')}
            >
              仅看错题 ({examReport.total - examReport.correct})
            </button>
            <button
              className={`seg-btn ${reportFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => setReportFilter('all')}
            >
              全部题目 ({examReport.total})
            </button>
          </div>

          {shown.map(d => (
            <div key={d.q.id} className="card report-item">
              <div className="ov-card-head">
                <div className="ov-badges">
                  <span className="ov-idx">Q{d.q.no}</span>
                  <span className="paper-badge">{d.q.chapterName}</span>
                  <span className={d.ok ? 'tag-ok' : 'tag-err'}>{d.ok ? '正确' : '错误'}</span>
                </div>
              </div>
              <div className="ov-stem">{d.q.stem}</div>
              <div className="ans-box">
                <div className="ans-row">
                  <span>你的选择：</span>
                  <strong className={d.ok ? 'text-ok' : 'text-err'}>{d.choice}</strong>
                  <span className="ml-8">正确答案：</span>
                  <strong className="text-ok">{d.q.answer}</strong>
                </div>
                {d.q.tip && (
                  <div className="exp-text">
                    <strong>考点提示：</strong>
                    {d.q.tip}
                  </div>
                )}
              </div>
            </div>
          ))}
          <button className="btn-primary btn-block mt-16 mb-24" onClick={onExit}>
            返回首页
          </button>
        </div>
      </div>
    );
  }

  if (!currentQ) return null;
  const curAns = answers[currentQ.id];
  const showResult = !isExam && (recite || curAns?.submitted);
  const isFav = state.favorites.includes(currentQ.id);
  const drawKey = `mcq_${currentQ.id}`;
  const hasSketch = (state.drawings[drawKey]?.lines?.length || 0) > 0;

  return (
    <div className="practice-shell">
      <div className="practice-topbar">
        <button
          className="icon-btn"
          onClick={() => (isExam ? setConfirmSubmitOpen(true) : onExit())}
          aria-label="返回"
        >
          <IconBack />
        </button>

        <div className="practice-title-wrap">
          <div className="practice-title">{session.title}</div>
          <div className="practice-counter">
            {index + 1} / {questions.length} · 原题 #{currentQ.no}
          </div>
        </div>

        <div className="practice-actions">
          <button
            className={`icon-btn ${hasSketch ? 'text-primary' : ''}`}
            onClick={() => onOpenSketch(drawKey, `Q${currentQ.no}. ${currentQ.stem}`)}
            aria-label="手写演算"
          >
            <IconPen />
          </button>
          {isExam ? (
            <>
              <button
                className={`timer-pill ${timeLeft < 120 ? 'is-warn' : ''}`}
                onClick={() => setPaused(p => !p)}
              >
                <IconClock />
                <span>{paused ? '暂停' : formatTimer(timeLeft)}</span>
              </button>
              <button className="submit-exam-btn" onClick={() => setConfirmSubmitOpen(true)}>
                交卷
              </button>
            </>
          ) : (
            <>
              <button
                className={`toggle-pill ${recite ? 'is-on' : ''}`}
                onClick={() => setRecite(r => !r)}
              >
                {recite ? '背题中' : '背题'}
              </button>
              <button className="icon-btn" onClick={() => onToggleFav(currentQ.id)} aria-label="收藏">
                <IconStar filled={isFav} />
              </button>
            </>
          )}
          <button className="icon-btn" onClick={() => setSheetOpen(true)} aria-label="答题卡">
            <IconGrid />
          </button>
        </div>
      </div>

      <div className="top-progress-track">
        <div
          className="top-progress-fill"
          style={{ width: `${((index + 1) / questions.length) * 100}%` }}
        />
      </div>

      <div className="practice-body" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
        {paused && isExam && (
          <div className="pause-overlay" onClick={() => setPaused(false)}>
            <div className="card pause-card">
              <h3>考试已暂停</h3>
              <p>点击任意处恢复计时</p>
            </div>
          </div>
        )}

        <div className="card q-card">
          <div className="q-meta-row">
            <div className="ov-badges">
              <span className="type-pill">单选题</span>
              <span className="paper-badge">{currentQ.chapterName}</span>
            </div>
            {state.wrongIds.includes(currentQ.id) && (
              <span className="wrong-badge">
                错 {state.records[currentQ.id]?.wrongCount || 1} 次
              </span>
            )}
          </div>

          <div className="q-stem">{currentQ.stem}</div>

          <div className="opt-list">
            {currentQ.options.map(opt => {
              const selected = curAns?.choice === opt.key;
              const isAns = opt.key === currentQ.answer;
              let cls = 'opt-card';
              if (showResult) {
                if (isAns) cls += ' is-ok';
                else if (selected) cls += ' is-err';
              } else if (selected) {
                cls += ' is-selected';
              }
              return (
                <button
                  key={opt.key}
                  className={cls}
                  onClick={() => !recite && handleSelect(opt.key)}
                >
                  <span className="opt-badge">{opt.key}</span>
                  <span className="opt-text">{opt.text}</span>
                  {showResult && isAns && (
                    <span className="opt-icon ok">
                      <IconCheck />
                    </span>
                  )}
                  {showResult && !isAns && selected && (
                    <span className="opt-icon err">
                      <IconX />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {showResult && (
            <div className="ans-box mt-14">
              <div className="ans-row">
                <span className="ans-label">正确答案：</span>
                <strong className="text-ok">{currentQ.answer}</strong>
              </div>
              {currentQ.tip && (
                <div className="exp-text">
                  <strong>考点提示：</strong>
                  {currentQ.tip}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="practice-bottom">
        <button className="btn-secondary nav-btn" disabled={index === 0} onClick={() => goTo(index - 1)}>
          上一题
        </button>
        <div className="swipe-hint">左右滑切题 · 右上角可演算</div>
        {index < questions.length - 1 ? (
          <button className="btn-primary nav-btn" onClick={() => goTo(index + 1)}>
            下一题
          </button>
        ) : isExam ? (
          <button className="btn-primary nav-btn" onClick={() => setConfirmSubmitOpen(true)}>
            交卷评分
          </button>
        ) : (
          <button className="btn-primary nav-btn" onClick={onExit}>
            完成返回
          </button>
        )}
      </div>

      <Modal open={sheetOpen} onClose={() => setSheetOpen(false)} title="答题卡">
        <div className="sheet-grid">
          {questions.map((q, idx) => {
            const a = answers[q.id];
            let cls = idx === index ? ' is-current' : '';
            if (isExam && a?.choice) cls += ' is-filled';
            else if (!isExam && a?.submitted) cls += a.choice === q.answer ? ' is-ok' : ' is-err';
            return (
              <button
                key={q.id}
                className={`sheet-cell ${cls}`}
                onClick={() => {
                  setSheetOpen(false);
                  goTo(idx);
                }}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </Modal>

      <Modal
        open={confirmSubmitOpen}
        onClose={() => setConfirmSubmitOpen(false)}
        title="确认交卷？"
        footer={
          <div className="modal-btn-pair">
            <button className="btn-secondary" onClick={() => setConfirmSubmitOpen(false)}>
              继续作答
            </button>
            <button className="btn-primary" onClick={() => submitExam(false)}>
              立即交卷
            </button>
          </div>
        }
      >
        <p className="confirm-text">
          已作答 <strong>{Object.keys(answers).length}</strong> / {questions.length} 题，交卷后立即统计成绩与分章得分率。
        </p>
      </Modal>
    </div>
  );
}
