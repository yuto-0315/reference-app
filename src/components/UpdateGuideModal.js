import React from 'react';
import { CHANGELOG, CHANGE_TYPE_LABELS } from '../utils/changelog';
import useDialog from '../hooks/useDialog';
import { X } from 'lucide-react';

const UpdateGuideModal = ({ isOpen, onClose }) => {
    const dialogRef = useDialog(isOpen, onClose);

    if (!isOpen) return null;

    // バージョンが上がると自動で開くため、まず最新版で何が変わったかを示す
    const latestRelease = CHANGELOG[0];

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div ref={dialogRef} className="modal-content update-guide-modal" role="dialog" aria-modal="true" aria-labelledby="update-guide-title" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h2 id="update-guide-title">アップデートのお知らせ</h2>
                    <button type="button" className="modal-close" onClick={onClose} aria-label="閉じる"><X size={20} /></button>
                </div>

                <div className="modal-body">
                    <h3>v{latestRelease.version} の変更点</h3>
                    <ul className="changelog-changes">
                        {latestRelease.changes.map((change, index) => (
                            <li key={index}>{CHANGE_TYPE_LABELS[change.type]}：{change.description}</li>
                        ))}
                    </ul>

                    {/* 更新のたびに毎回読む内容ではないため、変更点だけを先に見せ、使い方は開いたときだけ出す */}
                    <details className="update-guide-more">
                        <summary>ISBN・論文名から取り込む方法</summary>
                        <ol>
                            <li>「文献を追加」で入力画面を開き、本は ISBN、論文は論文名で検索します。</li>
                            <li>論文は検索結果から選びます。取り込める項目が確認画面に出ます。</li>
                            <li>著者の姓と名の分かれ目を確かめ、必要なら直して「フォームに反映」を押します。</li>
                        </ol>
                        <p>本は国立国会図書館サーチ、論文は CiNii Research から取り込みます。DOI があれば DOI のリンクも入ります。</p>

                        <h3>うまくいかないとき</h3>
                        <ul>
                            <li>「アクセスが集中しています」と出たら、表示された時間だけ待ってからもう一度検索してください。その間も各項目は手で入力できます。</li>
                            <li>本が見つからないときは、ISBN の数字（10桁または13桁）を確かめてください。古い本や非売品は登録されていないことがあります。</li>
                            <li>団体出版本で取り込むと、著者（「文部科学省 編」の文部科学省など）が執筆団体に入ります。著者がない本は出版社が入るので、違う場合は直してください。</li>
                            <li>日本人の姓名は自動で分けきれないことがあります。確認画面の「前から○文字を姓に分ける」で直せます。</li>
                        </ul>
                    </details>

                </div>

                <div className="modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>閉じる</button>
                </div>
            </div>
        </div>
    );
};

export default UpdateGuideModal;
