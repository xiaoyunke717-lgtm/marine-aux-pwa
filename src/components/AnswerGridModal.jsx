import React, { useState } from 'react';
import Modal from './Modal';

export default function AnswerGridModal({ open, onClose, bank, state, onJumpQuestion }) {
  const [selectedQ, setSelectedQ] = useState(null);

  if (!open) return null;

  return (
    <>
      <Modal
        open={open}
        onClose={() => {
          setSelectedQ(null);
          onClose();
        }}
        title="400 单选答案速查（点击题号看原题）"
      >
        <div className="ans-grid-legend">
          <span className="legend-dot ok">已掌握</span>
          <span className="legend-dot err">待巩固</span>
          <span className="legend-dot plain">未做</span>
        </div>
        <div className="quick-ans-grid">
          {bank.mcq.map(q => {
            const rec = state.records[q.id];
            const cls =
              rec?.status === 'correct'
                ? 'is-ok'
                : rec?.status === 'wrong'
                  ? 'is-err'
                  : '';
            return (
              <button
                key={q.id}
                className={`quick-ans-cell ${cls}`}
                onClick={() => setSelectedQ(q)}
              >
                <span className="qa-no">{q.no}.</span>
                <strong>{q.answer}</strong>
              </button>
            );
          })}
        </div>
      </Modal>

      <Modal
        open={!!selectedQ}
        onClose={() => setSelectedQ(null)}
        title={selectedQ ? `第 ${selectedQ.no} 题 · ${selectedQ.chapterName}` : ''}
        footer={
          selectedQ && (
            <button
              className="btn-primary btn-block"
              onClick={() => {
                const q = selectedQ;
                setSelectedQ(null);
                onClose();
                onJumpQuestion(q.no);
              }}
            >
              在刷题页打开第 {selectedQ.no} 题
            </button>
          )
        }
      >
        {selectedQ && (
          <div>
            <div className="ov-stem">{selectedQ.stem}</div>
            <div className="ov-options">
              {selectedQ.options.map(o => (
                <div
                  key={o.key}
                  className={`ov-opt ${o.key === selectedQ.answer ? 'is-ans' : ''}`}
                >
                  <span className="ov-opt-key">{o.key}.</span>
                  <span>{o.text}</span>
                </div>
              ))}
            </div>
            {selectedQ.tip && (
              <div className="ans-box mt-12">
                <div className="exp-text" style={{ borderTop: 'none', paddingTop: 0, marginTop: 0 }}>
                  <strong>考点提示：</strong>
                  {selectedQ.tip}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
