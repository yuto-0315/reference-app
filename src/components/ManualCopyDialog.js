import React from 'react';
import { X } from 'lucide-react';
import useDialog from '../hooks/useDialog';

// クリップボードを使えない環境（http で開いたページや一部のアプリ内ブラウザなど）でも、
// 文字を選んだ状態で見せ、自分でコピーできるようにする
const ManualCopyDialog = ({ text, onClose }) => {
  const dialogRef = useDialog(true, onClose);
  const rows = Math.min(10, Math.max(3, text.split('\n').length + 1));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal-content manual-copy-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="manual-copy-title"
        aria-describedby="manual-copy-hint"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="manual-copy-title">自動でコピーできませんでした</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="閉じる"><X size={20} /></button>
        </div>
        <div className="modal-body">
          <p id="manual-copy-hint">下の文字を選択してあります。Ctrl+C（Mac は ⌘+C）でコピーしてください。</p>
          {/* 開いたらここへフォーカスを移し、全体を選んだ状態にする（useDialog の data-autofocus） */}
          <textarea
            className="manual-copy-text"
            value={text}
            readOnly
            rows={rows}
            aria-label="コピーする文字"
            data-autofocus
            onFocus={(e) => e.target.select()}
          />
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>閉じる</button>
        </div>
      </div>
    </div>
  );
};

export default ManualCopyDialog;
