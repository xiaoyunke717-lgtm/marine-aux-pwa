import React, { useCallback, useEffect, useRef, useState } from 'react';
import bank from './data/marineBank.json';
import {
  applyAnswerRecord,
  DEFAULT_STATE,
  loadState,
  saveState,
  scheduleCardReview
} from './utils/storage';
import { syncThemeColor } from './utils/pwa';
import { IconDeck, IconHome, IconList, IconProfile } from './components/Icons';
import HomeView from './views/HomeView';
import OverviewView from './views/OverviewView';
import DeckView from './views/DeckView';
import WrongAndMineView from './views/WrongAndMineView';
import PracticeView from './views/PracticeView';
import AnswerGridModal from './components/AnswerGridModal';
import ImageViewer from './components/ImageViewer';
import SketchPad from './components/SketchPad';

export default function App() {
  const [state, setState] = useState(() => loadState());
  const [tab, setTab] = useState('home'); // 'home' | 'overview' | 'deck' | 'mine'
  const [activeSession, setActiveSession] = useState(null);
  const [answerGridOpen, setAnswerGridOpen] = useState(false);
  const [previewImg, setPreviewImg] = useState(null); // { src, title }
  const [sketchCtx, setSketchCtx] = useState(null); // { key, summary }
  const [deckJumpId, setDeckJumpId] = useState(null);
  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef(null);

  const notify = useCallback(msg => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2200);
  }, []);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const isDark = state.settings.theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-fs', state.settings.fontSize || 'md');
    syncThemeColor(isDark);
  }, [state.settings.theme, state.settings.fontSize]);

  const handleStartPractice = useCallback(cfg => {
    if (!cfg.questionIds?.length) {
      notify('当前分组暂无题目');
      return;
    }
    setState(prev => ({
      ...prev,
      lastSession: {
        modeKey: cfg.modeKey,
        title: cfg.title,
        questionIds: cfg.questionIds,
        index: cfg.initialIndex || 0
      }
    }));
    setActiveSession({ ...cfg, isExam: false });
  }, [notify]);

  const handleStartExam = useCallback(cfg => {
    setActiveSession({ ...cfg, isExam: true, initialIndex: 0 });
  }, []);

  const handleRecordAnswer = useCallback((id, isCorrect, ans) => {
    setState(prev => applyAnswerRecord(prev, id, isCorrect, ans));
  }, []);

  const handleRateCard = useCallback((cardId, grade) => {
    setState(prev => scheduleCardReview(prev, cardId, grade));
  }, []);

  const handleToggleFav = useCallback(id => {
    setState(prev => {
      const exists = prev.favorites.includes(id);
      return {
        ...prev,
        favorites: exists ? prev.favorites.filter(x => x !== id) : [id, ...prev.favorites]
      };
    });
  }, []);

  const handleUpdateLastIndex = useCallback(idx => {
    setState(prev => {
      if (!prev.lastSession || prev.lastSession.index === idx) return prev;
      return { ...prev, lastSession: { ...prev.lastSession, index: idx } };
    });
  }, []);

  const handleFinishExam = useCallback(report => {
    setState(prev => ({
      ...prev,
      examHistory: [
        {
          id: String(Date.now()),
          title: report.title,
          total: report.total,
          correct: report.correct,
          score: report.score,
          spentSec: report.spentSec
        },
        ...prev.examHistory
      ].slice(0, 20)
    }));
  }, []);

  const handleSaveSketch = useCallback((key, lines) => {
    setState(prev => {
      const nextDrawings = { ...(prev.drawings || {}) };
      if (!lines || lines.length === 0) delete nextDrawings[key];
      else nextDrawings[key] = { time: Date.now(), lines };
      return { ...prev, drawings: nextDrawings };
    });
  }, []);

  const handleJumpMcqNo = useCallback(
    no => {
      handleStartPractice({
        modeKey: 'all_seq',
        title: '全库顺序练习',
        questionIds: bank.mcq.map(q => q.id),
        initialIndex: Math.max(0, no - 1)
      });
    },
    [handleStartPractice]
  );

  const handleOpenDeckItem = useCallback(id => {
    setDeckJumpId(id);
    setTab('deck');
  }, []);

  return (
    <div className="app-shell">
      {activeSession ? (
        <PracticeView
          bank={bank}
          session={activeSession}
          state={state}
          onRecordAnswer={handleRecordAnswer}
          onToggleFav={handleToggleFav}
          onUpdateLastIndex={handleUpdateLastIndex}
          onFinishExam={handleFinishExam}
          onOpenSketch={(key, summary) => setSketchCtx({ key, summary })}
          onExit={() => setActiveSession(null)}
        />
      ) : (
        <>
          <main className="app-main">
            {tab === 'home' && (
              <HomeView
                bank={bank}
                state={state}
                onStartPractice={handleStartPractice}
                onStartExam={handleStartExam}
                onGoOverview={() => setTab('overview')}
                onOpenAnswerGrid={() => setAnswerGridOpen(true)}
                onOpenDeckReview={() => setTab('deck')}
              />
            )}
            {tab === 'overview' && (
              <OverviewView
                bank={bank}
                state={state}
                onToggleFav={handleToggleFav}
                onStartPractice={handleStartPractice}
                onOpenAnswerGrid={() => setAnswerGridOpen(true)}
                onPreviewImage={(src, title) => setPreviewImg({ src, title })}
                onOpenDeckItem={handleOpenDeckItem}
              />
            )}
            {tab === 'deck' && (
              <DeckView
                bank={bank}
                state={state}
                initialCardId={deckJumpId}
                onClearInitialCard={() => setDeckJumpId(null)}
                onRateCard={handleRateCard}
                onToggleFav={handleToggleFav}
                onPreviewImage={(src, title) => setPreviewImg({ src, title })}
                onOpenSketch={(key, summary) => setSketchCtx({ key, summary })}
              />
            )}
            {tab === 'mine' && (
              <WrongAndMineView
                bank={bank}
                state={state}
                onChangeWrongRule={rule =>
                  setState(prev => ({ ...prev, settings: { ...prev.settings, wrongRule: rule } }))
                }
                onRemoveWrong={id =>
                  setState(prev => ({ ...prev, wrongIds: prev.wrongIds.filter(x => x !== id) }))
                }
                onToggleFav={handleToggleFav}
                onStartPractice={handleStartPractice}
                onOpenDeckItem={handleOpenDeckItem}
                onUpdateSettings={patch =>
                  setState(prev => ({ ...prev, settings: { ...prev.settings, ...patch } }))
                }
                onClearDrawings={() => setState(prev => ({ ...prev, drawings: {} }))}
                onImportState={next => setState(next)}
                onResetAll={() => setState(structuredClone(DEFAULT_STATE))}
                notify={notify}
              />
            )}
          </main>

          <nav className="bottom-nav">
            {[
              { id: 'home', label: '首页', Icon: IconHome },
              { id: 'overview', label: '速览', Icon: IconList },
              { id: 'deck', label: '图卡', Icon: IconDeck },
              { id: 'mine', label: '错题·我', Icon: IconProfile, badge: state.wrongIds.length }
            ].map(item => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  className={`nav-tab ${active ? 'is-active' : ''}`}
                  onClick={() => setTab(item.id)}
                >
                  <span className="nav-icon-wrap">
                    <item.Icon active={active} />
                    {item.badge > 0 && (
                      <span className="nav-badge">{item.badge > 99 ? '99+' : item.badge}</span>
                    )}
                  </span>
                  <span className="nav-label">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </>
      )}

      <AnswerGridModal
        open={answerGridOpen}
        onClose={() => setAnswerGridOpen(false)}
        bank={bank}
        state={state}
        onJumpQuestion={handleJumpMcqNo}
      />

      <ImageViewer
        src={previewImg?.src}
        title={previewImg?.title}
        onClose={() => setPreviewImg(null)}
      />

      <SketchPad
        open={!!sketchCtx}
        drawingKey={sketchCtx?.key}
        questionSummary={sketchCtx?.summary}
        initialLines={sketchCtx ? state.drawings?.[sketchCtx.key]?.lines : []}
        theme={state.settings.theme}
        onSaveLines={handleSaveSketch}
        onClose={() => setSketchCtx(null)}
      />

      {toastMsg && <div className="toast-pill">{toastMsg}</div>}
    </div>
  );
}
