import React, { useCallback, useRef } from 'react';
import useDialog from '../hooks/useDialog';
import { X } from 'lucide-react';
import ReferenceForm from './ReferenceForm';

// 文献の入力画面（追加・編集・AIで読み取った内容の手直しで共通）。
// 一覧の上に重ねて開き、閉じれば一覧の同じ位置に戻るので、入力と一覧を行き来しなくてよい
// subtitle：何を編集しているか（編集する文献の書名など）。discardMessage：書きかけを閉じるときの確認
const ReferenceFormModal = ({ reference, onSubmit, onClose, title, subtitle, submitLabel, discardMessage }) => {
  const isDirtyRef = useRef(false);

  const handleDirtyChange = useCallback((isDirty) => { isDirtyRef.current = isDirty; }, []);

  // 書きかけの内容は、確認してから捨てる
  const requestClose = useCallback(() => {
    if (isDirtyRef.current && !window.confirm(discardMessage)) return;
    onClose();
  }, [onClose, discardMessage]);

  // 読み上げでも画面が開いたことが分かるよう見出しにフォーカスを移し、閉じたら開いたボタンへ戻す。
  // 検索結果や入力ガイドなど、この画面の上に開いた画面の Esc ではこの画面まで閉じない
  const dialogRef = useDialog(true, requestClose);

  return (
    <div className="modal-overlay" onClick={requestClose}>
      <div
        ref={dialogRef}
        className="modal-content edit-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="edit-modal-heading">
            <h2 id="edit-modal-title" tabIndex={-1} data-autofocus>{title}</h2>
            {subtitle && <p className="edit-modal-target">{subtitle}</p>}
          </div>
          <button type="button" className="modal-close" onClick={requestClose} aria-label="閉じる"><X size={20} /></button>
        </div>
        <div className="modal-body">
          <ReferenceForm
            onSubmit={onSubmit}
            initialData={reference}
            isEditing
            idPrefix="edit-"
            onCancel={requestClose}
            onDirtyChange={handleDirtyChange}
            submitLabel={submitLabel}
          />
        </div>
      </div>
    </div>
  );
};

export default ReferenceFormModal;
