const STORAGE_KEY = 'marine_aux_pwa_v1';

export const DEFAULT_STATE = {
  version: 1,
  records: {},       // { [id]: { status: 'correct'|'wrong', attempts, wrongCount, streak, lastAnsweredAt, day, lastAnswer } }
  wrongIds: [],      // string[]
  favorites: [],     // string[]
  reviews: {},       // { [cardId]: { grade: 1|2|3|4, intervalDays, reps, due, lastReviewedAt } }
  drawings: {},      // { [key]: { time, lines: number[][] } }
  settings: {
    theme: 'light',  // 'light' | 'dark'
    fontSize: 'md',  // 'sm' | 'md' | 'lg' | 'xl'
    wrongRule: '1',  // '1' | '2' | 'manual'
    autoNext: false
  },
  lastSession: null,
  examHistory: []
};

export function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings || {})
      },
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      reviews: parsed.reviews && typeof parsed.reviews === 'object' ? parsed.reviews : {},
      drawings: parsed.drawings && typeof parsed.drawings === 'object' ? parsed.drawings : {},
      examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : []
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function applyAnswerRecord(prevState, itemId, isCorrect, lastAnswer = null) {
  const prevRec = prevState.records[itemId] || {
    status: 'unseen',
    attempts: 0,
    wrongCount: 0,
    streak: 0,
    lastAnsweredAt: 0,
    day: '',
    lastAnswer: null
  };

  const rule = prevState.settings.wrongRule || '1';
  const wasWrong = prevState.wrongIds.includes(itemId);
  let nextWrongIds = [...prevState.wrongIds];

  const nextStreak = isCorrect ? prevRec.streak + 1 : 0;
  const nextWrongCount = isCorrect ? prevRec.wrongCount : prevRec.wrongCount + 1;

  if (!isCorrect) {
    nextWrongIds = [itemId, ...nextWrongIds.filter(id => id !== itemId)];
  } else if (wasWrong) {
    if (rule === '1') {
      nextWrongIds = nextWrongIds.filter(id => id !== itemId);
    } else if (rule === '2' && nextStreak >= 2) {
      nextWrongIds = nextWrongIds.filter(id => id !== itemId);
    }
  }

  return {
    ...prevState,
    records: {
      ...prevState.records,
      [itemId]: {
        status: isCorrect ? 'correct' : 'wrong',
        attempts: prevRec.attempts + 1,
        wrongCount: nextWrongCount,
        streak: nextStreak,
        lastAnsweredAt: Date.now(),
        day: todayKey(),
        lastAnswer
      }
    },
    wrongIds: nextWrongIds
  };
}

/**
 * 4-grade spaced repetition scheduler (inspired by 弦光物理 FSRS deck):
 * grade: 1 = 忘了 (10 min), 2 = 模糊 (1 day), 3 = 记住 (3 -> 7 -> 14 -> 30d), 4 = 熟练 (7 -> 15 -> 30d)
 */
export function scheduleCardReview(prevState, cardId, grade, nowMs = Date.now()) {
  const prev = prevState.reviews[cardId];
  const prevReps = prev?.reps || 0;
  let intervalDays = 1;
  let nextReps = prevReps + 1;

  if (grade === 1) {
    intervalDays = 10 / (24 * 60); // 10 minutes
    nextReps = 0;
  } else if (grade === 2) {
    intervalDays = 1;
  } else if (grade === 3) {
    const seq = [3, 7, 14, 30];
    intervalDays = seq[Math.min(prevReps, seq.length - 1)];
  } else if (grade === 4) {
    const seq = [7, 15, 30, 45];
    intervalDays = seq[Math.min(prevReps, seq.length - 1)];
  }

  const due = nowMs + Math.round(intervalDays * 86400000);
  const nextReview = {
    grade,
    intervalDays,
    reps: nextReps,
    due,
    lastReviewedAt: nowMs
  };

  let next = {
    ...prevState,
    reviews: {
      ...prevState.reviews,
      [cardId]: nextReview
    }
  };
  // Also reflect in records & wrongIds: grade 1/2 marks for review; grade 3/4 marks mastered
  next = applyAnswerRecord(next, cardId, grade >= 3, `grade_${grade}`);
  return next;
}

export function formatDueLabel(dueMs, nowMs = Date.now()) {
  if (!dueMs) return '未练';
  const diff = dueMs - nowMs;
  if (diff <= 0) return '已到期';
  const mins = Math.round(diff / 60000);
  if (mins < 60) return `${mins} 分钟后`;
  const hrs = Math.round(diff / 3600000);
  if (hrs < 24) return `${hrs} 小时后`;
  const days = Math.round(diff / 86400000);
  return `${days} 天后`;
}

export function validateBackup(jsonText) {
  let obj;
  try {
    obj = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'JSON 格式无效，请检查备份文本是否完整。' };
  }
  if (!obj || typeof obj !== 'object' || !obj.records || typeof obj.records !== 'object') {
    return { ok: false, error: '数据结构不匹配，缺少 records 字段。' };
  }
  return {
    ok: true,
    state: {
      ...structuredClone(DEFAULT_STATE),
      records: obj.records,
      wrongIds: Array.isArray(obj.wrongIds) ? obj.wrongIds : [],
      favorites: Array.isArray(obj.favorites) ? obj.favorites : [],
      reviews: obj.reviews && typeof obj.reviews === 'object' ? obj.reviews : {},
      drawings: obj.drawings && typeof obj.drawings === 'object' ? obj.drawings : {},
      settings: {
        ...DEFAULT_STATE.settings,
        ...(obj.settings || {})
      },
      lastSession: obj.lastSession || null,
      examHistory: Array.isArray(obj.examHistory) ? obj.examHistory : []
    }
  };
}
