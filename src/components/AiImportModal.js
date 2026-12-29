import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, Info, Pencil, TriangleAlert, X } from 'lucide-react';
import useDialog from '../hooks/useDialog';
import ReferenceFormModal from './ReferenceFormModal';
import { buildAiPrompt, readAiReply, PASTE_FIELD_LABEL } from '../utils/aiImport';
import { findReferenceProblems } from '../utils/validation';
import { findDuplicateCached } from '../utils/duplicateLookup';
import { copyText } from '../utils/clipboard';
import { REFERENCE_TYPES, formatReference, getReferenceTypeFields, migrateReferenceData } from '../utils/formatters';

const PROMPT_COPIED_FEEDBACK_MS = 3000;

const toOutputText = (reference) => formatReference(migrateReferenceData(reference));

// 「authors.0.lastName」のような項目のキーを、入力欄の名前（著者など）にまとめる
const describeProblemFields = (reference, problems) => {
  const labelByKey = Object.fromEntries(getReferenceTypeFields(reference.type).map(field => [field.key, field.label]));
  return [...new Set(Object.keys(problems).map(key => labelByKey[key.split('.')[0]] || key.split('.')[0]))].join('・');
};

// 読み取った文献ごとに、登録できるか（足りない項目・登録済みの文献との重複）を調べる
const reviewCandidates = (candidates, references) => {
  const seenTexts = new Set();
  return candidates.map(candidate => {
    const problems = findReferenceProblems(candidate.reference);
    const outputText = toOutputText(candidate.reference);
    const registered = findDuplicateCached(references, candidate.reference);
    const repeatsEarlier = seenTexts.has(outputText);
    seenTexts.add(outputText);
    const problemFields = Object.keys(problems).length > 0 ? describeProblemFields(candidate.reference, problems) : '';
    return { ...candidate, outputText, registered, repeatsEarlier, problemFields, isReady: !problemFields && !registered && !repeatsEarlier };
  });
};

// AIチャットに資料を読み取らせ、返ってきたJSONを確かめてから登録する
const AiImportModal = ({ references, onRegister, onClose }) => {
  const prompt = useMemo(buildAiPrompt, []);
  const [replyText, setReplyText] = useState('');
  const [readError, setReadError] = useState('');
  const [copyState, setCopyState] = useState('idle'); // 'idle' | 'copied' | 'failed'
  // 読み取った文献（key は確認画面の中だけで使う番号）。null の間は貼り付けの画面を出す
  const [candidates, setCandidates] = useState(null);
  const [invalidCount, setInvalidCount] = useState(0);
  const [excludedKeys, setExcludedKeys] = useState(new Set());
  const [editingKey, setEditingKey] = useState(null);
  const copyTimerRef = useRef(null);
  const promptDetailsRef = useRef(null);
  const reviewHeadingRef = useRef(null);
  const replyFieldRef = useRef(null);

  const reviewed = useMemo(() => (candidates ? reviewCandidates(candidates, references) : []), [candidates, references]);
  const registeringItems = reviewed.filter(item => item.isReady && !excludedKeys.has(item.key));

  // 貼り付けた返答や、確認画面で直した内容は、閉じると消えるので確かめる
  const requestClose = () => {
    if (replyText.trim() !== '' && !window.confirm('読み取った内容はまだ登録していません。閉じますか？')) return;
    onClose();
  };
  const dialogRef = useDialog(true, requestClose);

  // 閉じたあとに「コピーしました」を消すタイマーが残らないようにする
  useEffect(() => () => clearTimeout(copyTimerRef.current), []);

  const copyPrompt = async () => {
    clearTimeout(copyTimerRef.current);
    const copied = await copyText(prompt);
    if (copied) {
      setCopyState('copied');
      copyTimerRef.current = setTimeout(() => setCopyState('idle'), PROMPT_COPIED_FEEDBACK_MS);
      return;
    }
    // コピーできない環境でも、指示文を開いて選んだ状態にし、自分でコピーできるようにする
    setCopyState('failed');
    const details = promptDetailsRef.current;
    if (!details) return;
    details.open = true;
    details.querySelector('textarea')?.focus();
  };

  const readReply = () => {
    const result = readAiReply(replyText);
    setReadError(result.error);
    if (result.error) {
      replyFieldRef.current?.focus();
      return;
    }
    setCandidates(result.candidates.map((candidate, index) => ({ ...candidate, key: index })));
    setInvalidCount(result.invalidCount);
    setExcludedKeys(new Set());
    requestAnimationFrame(() => reviewHeadingRef.current?.focus());
  };

  const backToPaste = () => {
    setCandidates(null);
    requestAnimationFrame(() => replyFieldRef.current?.focus());
  };

  const toggleExcluded = (key) => {
    setExcludedKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // 直したものは登録するつもりのものなので、外していても登録する側に戻す
  const saveEdit = (data) => {
    setCandidates(prev => prev.map(candidate => (candidate.key === editingKey ? { ...candidate, reference: data } : candidate)));
    setExcludedKeys(prev => {
      const next = new Set(prev);
      next.delete(editingKey);
      return next;
    });
    setEditingKey(null);
  };

  const editingCandidate = candidates?.find(candidate => candidate.key === editingKey);
  const blockedCount = reviewed.length - reviewed.filter(item => item.isReady).length;

  return (
    <div className="modal-overlay" onClick={requestClose}>
      <div
        ref={dialogRef}
        className="modal-content ai-import-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-import-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="ai-import-title" tabIndex={-1} data-autofocus>AIで資料から読み取る</h2>
          <button type="button" className="modal-close" onClick={requestClose} aria-label="閉じる"><X size={20} /></button>
        </div>

        {!candidates ? (
          <>
            <div className="modal-body">
              <ol className="ai-steps">
                <li className="ai-step">
                  <h3>指示文と資料をAIチャットに送る</h3>
                  <p>
                    ChatGPT・Gemini・Claude などに指示文を貼り付け、論文のPDFや本の奥付の写真などを添えて送ります。
                  </p>
                  <div className="ai-copy-row">
                    <button type="button" className="btn btn-secondary" onClick={copyPrompt}>
                      <Copy size={16} />指示文をコピー
                    </button>
                    <span className="ai-copy-feedback" role="status">
                      {copyState === 'copied' && <><Check size={16} />コピーしました</>}
                      {copyState === 'failed' && '自動でコピーできませんでした。下の指示文を選択してあるので、Ctrl+C（Mac は ⌘+C）でコピーしてください'}
                    </span>
                  </div>
                  <details className="ai-prompt-details" ref={promptDetailsRef}>
                    <summary>指示文を見る</summary>
                    <textarea
                      className="ai-prompt-text"
                      value={prompt}
                      readOnly
                      rows={10}
                      aria-label="AIに送る指示文"
                      onFocus={(e) => e.target.select()}
                    />
                  </details>
                  <p className="ai-caution">
                    <Info size={16} />資料はAIのサービスに送られます。大学の決まりや利用規約を確かめてから使ってください。
                  </p>
                </li>

                <li className="ai-step">
                  <h3>
                    <label htmlFor="ai-reply">AIの返答を貼り付ける</label>
                  </h3>
                  <p id="ai-reply-hint">返答のコードブロックを貼り付けます。返答全体でもかまいません。</p>
                  <textarea
                    id="ai-reply"
                    ref={replyFieldRef}
                    className={`ai-reply-text${readError ? ' error' : ''}`}
                    value={replyText}
                    onChange={(e) => { setReplyText(e.target.value); setReadError(''); }}
                    rows={8}
                    placeholder={PASTE_FIELD_LABEL}
                    aria-invalid={Boolean(readError)}
                    aria-describedby={readError ? 'ai-reply-hint ai-reply-error' : 'ai-reply-hint'}
                    spellCheck={false}
                  />
                  {readError && <p id="ai-reply-error" className="error-message" role="alert">{readError}</p>}
                </li>
              </ol>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={requestClose}>キャンセル</button>
              <button type="button" className="btn btn-primary" onClick={readReply}>読み取って確認する</button>
            </div>
          </>
        ) : (
          <>
            <div className="modal-body">
              <h3 className="ai-review-title" ref={reviewHeadingRef} tabIndex={-1}>
                {reviewed.length}件を読み取りました
              </h3>
              <p className="ai-review-lead">
                参考文献一覧に出る形で表示しています。読み間違いがないか資料と見比べ、違うところは「直す」で直してください。
              </p>
              {invalidCount > 0 && (
                <p className="ai-review-notice">
                  <TriangleAlert size={16} />文献の種類が分からず、{invalidCount}件を読み取れませんでした。必要なら「文献を追加」から入力してください。
                </p>
              )}
              <ul className="ai-review-list">
                {reviewed.map((item, index) => {
                  const typeLabel = REFERENCE_TYPES[item.reference.type];
                  const itemName = `${index + 1}件目（${item.reference.title || 'タイトルなし'}）`;
                  return (
                    <li key={item.key} className={`ai-review-item${item.isReady && !excludedKeys.has(item.key) ? '' : ' is-skipped'}`}>
                      <div className="ai-review-head">
                        {item.isReady ? (
                          <label className="ai-review-check">
                            <input
                              type="checkbox"
                              checked={!excludedKeys.has(item.key)}
                              onChange={() => toggleExcluded(item.key)}
                              aria-label={`${itemName}を登録する`}
                            />
                            登録する
                          </label>
                        ) : (
                          <span className="ai-review-status">登録しません</span>
                        )}
                        <span className="ai-review-type">{typeLabel}</span>
                        <button
                          type="button"
                          className="btn btn-secondary btn-small ai-review-edit"
                          onClick={() => setEditingKey(item.key)}
                          aria-label={`${itemName}を直す`}
                        >
                          <Pencil size={16} />直す
                        </button>
                      </div>
                      <p className="ai-review-text">{item.outputText}</p>
                      {item.problemFields && (
                        <p className="ai-review-problem">
                          <TriangleAlert size={16} />「{item.problemFields}」が足りないか、形が違います
                        </p>
                      )}
                      {item.registered && (
                        <p className="ai-review-problem">
                          <TriangleAlert size={16} />登録済みの「{item.registered.title || 'タイトルなし'}」と同じ内容です
                        </p>
                      )}
                      {item.repeatsEarlier && (
                        <p className="ai-review-problem">
                          <TriangleAlert size={16} />この中の前の文献と同じ内容です
                        </p>
                      )}
                      {item.note && (
                        <p className="ai-review-note"><Info size={16} />メモ：{item.note}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="modal-footer ai-review-footer">
              <button type="button" className="btn btn-secondary ai-back" onClick={backToPaste}>
                <ArrowLeft size={16} />貼り付け直す
              </button>
              {blockedCount > 0 && (
                <span className="ai-review-summary">{blockedCount}件は登録しません</span>
              )}
              <button type="button" className="btn btn-secondary" onClick={requestClose}>キャンセル</button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onRegister(registeringItems.map(item => item.reference))}
                disabled={registeringItems.length === 0}
              >
                {registeringItems.length}件を登録
              </button>
            </div>
          </>
        )}
      </div>

      {editingCandidate && (
        // 背景のクリックで、下にある読み取りの画面まで閉じないようにする
        <div onClick={(e) => e.stopPropagation()}>
          <ReferenceFormModal
            reference={editingCandidate.reference}
            title="読み取った内容を直す"
            subtitle={editingCandidate.reference.title || '（タイトルなし）'}
            submitLabel="この内容にする"
            discardMessage="直した内容が反映されていません。破棄して閉じますか？"
            onSubmit={saveEdit}
            onClose={() => setEditingKey(null)}
          />
        </div>
      )}
    </div>
  );
};

export default AiImportModal;
