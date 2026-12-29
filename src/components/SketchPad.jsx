import React, { useEffect, useRef, useState } from 'react';
import { IconUndo } from './Icons';

const CANVAS_W = 900;
const CANVAS_H = 1120;

export default function SketchPad({
  open,
  drawingKey,
  questionSummary,
  initialLines,
  theme,
  onSaveLines,
  onClose
}) {
  const canvasRef = useRef(null);
  const areaRef = useRef(null);
  const [lines, setLines] = useState([]);
  const [ink, setInk] = useState(0); // 0: primary ink, 1: cyan/blue, 2: crimson, 3: eraser
  const [status, setStatus] = useState('用手指在此画曲线或打草稿，松开自动保存');
  const removedRef = useRef([]);
  const ptrRef = useRef(null);
  const strokeRef = useRef(null);
  const confirmClearUntilRef = useRef(0);

  const isDark = theme === 'dark';
  const palette = isDark
    ? ['#EAEAF0', '#38BDF8', '#FB7185']
    : ['#0A2E4D', '#0284C7', '#DC2626'];

  useEffect(() => {
    if (!open) return;
    setLines(Array.isArray(initialLines) ? initialLines.map(l => l.slice()) : []);
    removedRef.current = [];
    setStatus(
      initialLines?.length
        ? `已载入 ${initialLines.length} 笔草稿，可继续修改`
        : '用手指在此画 H-Q / p-h / h-d 曲线或计算草稿'
    );
  }, [open, drawingKey]);

  const redraw = nextLines => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = isDark ? '#141B26' : '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Engineering dot grid
    ctx.fillStyle = isDark ? '#2B3648' : '#CBD5E1';
    for (let x = 24; x < CANVAS_W; x += 36) {
      for (let y = 24; y < CANVAS_H; y += 36) {
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const l of nextLines) {
      if (l.length < 3) continue;
      ctx.beginPath();
      ctx.strokeStyle = palette[l[0]] || palette[0];
      ctx.moveTo(l[1], l[2]);
      if (l.length === 3) ctx.lineTo(l[1] + 0.5, l[2]);
      for (let i = 3; i < l.length; i += 2) {
        ctx.lineTo(l[i], l[i + 1]);
      }
      ctx.stroke();
    }
  };

  useEffect(() => {
    if (!open) return;
    const resize = () => {
      const area = areaRef.current;
      const canvas = canvasRef.current;
      if (!area || !canvas) return;
      const w = Math.min(area.clientWidth, (area.clientHeight * CANVAS_W) / CANVAS_H);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${(w * CANVAS_H) / CANVAS_W}px`;
      redraw(lines);
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (areaRef.current) ro.observe(areaRef.current);
    return () => ro.disconnect();
  }, [open, lines, isDark]);

  if (!open) return null;

  const getPt = e => {
    const r = canvasRef.current.getBoundingClientRect();
    return [
      Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * CANVAS_W),
      Math.round(Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) * CANVAS_H)
    ];
  };

  const commitSave = nextLines => {
    onSaveLines(drawingKey, nextLines);
    setStatus(nextLines.length ? `已自动保存 · ${nextLines.length} 笔` : '画布已清空');
  };

  const eraseAt = (x, y, curLines) => {
    const copy = curLines.map(l => l.slice());
    for (let i = copy.length - 1; i >= 0; i--) {
      const l = copy[i];
      for (let j = 1; j < l.length; j += 2) {
        if ((l[j] - x) ** 2 + (l[j + 1] - y) ** 2 < 34 ** 2) {
          const [removed] = copy.splice(i, 1);
          removedRef.current.push([i, removed]);
          setLines(copy);
          commitSave(copy);
          return;
        }
      }
    }
  };

  const onPointerDown = e => {
    if (ptrRef.current !== null) return;
    e.preventDefault();
    ptrRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = getPt(e);
    if (ink === 3) {
      eraseAt(x, y, lines);
      return;
    }
    if (lines.length >= 220) {
      setStatus('当前页笔画较多，可先擦除或清空部分内容');
      return;
    }
    removedRef.current = [];
    const newStroke = [ink, x, y];
    strokeRef.current = newStroke;
    setLines(prev => [...prev, newStroke]);
  };

  const onPointerMove = e => {
    if (ptrRef.current !== e.pointerId) return;
    const [x, y] = getPt(e);
    if (ink === 3) {
      eraseAt(x, y, lines);
      return;
    }
    const st = strokeRef.current;
    if (!st || st.length >= 4000) return;
    const dx = st[st.length - 2] - x;
    const dy = st[st.length - 1] - y;
    if (dx * dx + dy * dy < 6) return;
    st.push(x, y);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = palette[st[0]] || palette[0];
      ctx.moveTo(x + dx, y + dy);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  };

  const onPointerUp = e => {
    if (ptrRef.current !== e.pointerId) return;
    ptrRef.current = null;
    if (strokeRef.current) {
      strokeRef.current = null;
      setLines(prev => {
        commitSave(prev);
        return prev;
      });
    }
  };

  const handleUndo = () => {
    setLines(prev => {
      const next = prev.slice();
      if (removedRef.current.length) {
        const [idx, line] = removedRef.current.pop();
        next.splice(idx, 0, line);
      } else {
        next.pop();
      }
      commitSave(next);
      return next;
    });
  };

  const handleClear = () => {
    const now = Date.now();
    if (now > confirmClearUntilRef.current) {
      confirmClearUntilRef.current = now + 3500;
      setStatus('再点一次「清空」删除本页全部笔画');
      return;
    }
    confirmClearUntilRef.current = 0;
    removedRef.current = [];
    setLines([]);
    commitSave([]);
  };

  return (
    <div className="pad-overlay">
      <div className="pad-head">
        <strong>手写演算 / 画图板</strong>
        <button className="btn-primary btn-sm" onClick={onClose}>
          完成返回
        </button>
      </div>
      {questionSummary && <div className="pad-question">{questionSummary}</div>}
      <div className="pad-area" ref={areaRef}>
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="pad-canvas"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
      </div>
      <div className="pad-toolbar">
        <div className="pad-inks">
          {palette.map((col, idx) => (
            <button
              key={idx}
              className={`ink-btn ${ink === idx ? 'is-active' : ''}`}
              onClick={() => {
                setInk(idx);
                setStatus('用手指书写或画坐标曲线，松开自动保存');
              }}
              aria-label={`墨水 ${idx + 1}`}
            >
              <i style={{ background: col }} />
            </button>
          ))}
          <button
            className={`ink-btn ${ink === 3 ? 'is-active' : ''}`}
            onClick={() => {
              setInk(3);
              setStatus('轻触笔画即可整笔擦除');
            }}
            aria-label="橡皮擦"
          >
            擦
          </button>
        </div>
        <div className="pad-ops">
          <button className="pad-op-btn" onClick={handleUndo} aria-label="撤销">
            <IconUndo />
          </button>
          <button className="pad-op-btn" onClick={handleClear}>
            清空
          </button>
        </div>
      </div>
      <div className="pad-status">{status}</div>
    </div>
  );
}
