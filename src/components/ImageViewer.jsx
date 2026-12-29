import React, { useEffect, useRef, useState } from 'react';

export default function ImageViewer({ src, title, onClose }) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef(null);

  useEffect(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, [src]);

  if (!src) return null;

  const setZoom = nextScale => {
    const clamped = Math.max(1, Math.min(3.5, nextScale));
    setScale(clamped);
    if (clamped === 1) setOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = e => {
    if (scale <= 1) return;
    dragRef.current = {
      id: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      ox: offset.x,
      oy: offset.y
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = e => {
    if (!dragRef.current || dragRef.current.id !== e.pointerId) return;
    setOffset({
      x: dragRef.current.ox + (e.clientX - dragRef.current.sx),
      y: dragRef.current.oy + (e.clientY - dragRef.current.sy)
    });
  };

  const handlePointerUp = e => {
    if (dragRef.current && dragRef.current.id === e.pointerId) {
      dragRef.current = null;
    }
  };

  return (
    <div className="iv-backdrop" onClick={onClose}>
      <div className="iv-topbar" onClick={e => e.stopPropagation()}>
        <div className="iv-title">{title || '高清系统图'}</div>
        <div className="iv-controls">
          {[1, 1.6, 2.5].map(z => (
            <button
              key={z}
              className={`iv-zoom-btn ${Math.abs(scale - z) < 0.15 ? 'is-active' : ''}`}
              onClick={() => setZoom(z)}
            >
              {z === 1 ? '原图' : `${z}x`}
            </button>
          ))}
          <button className="iv-close-btn" onClick={onClose}>
            ✕
          </button>
        </div>
      </div>

      <div
        className="iv-stage"
        onClick={e => e.stopPropagation()}
        onDoubleClick={() => setZoom(scale > 1.2 ? 1 : 2)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div
          className="iv-paper"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`
          }}
        >
          <img src={src} alt={title || '工程原理图'} draggable={false} />
        </div>
      </div>

      <div className="iv-hint" onClick={e => e.stopPropagation()}>
        双击放大或点顶部倍率切换 · 放大后可单指拖拽看细节
      </div>
    </div>
  );
}
