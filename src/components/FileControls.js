import React from 'react';
import { CircleCheck, Download, Eraser, TriangleAlert, Upload } from 'lucide-react';
import { describeElapsedDays } from '../utils/backupStatus';

// データはこのブラウザの中にしかないため、バックアップの状態を常に見えるところに出す
const BackupStatus = ({ lastBackup, hasChangesSinceBackup, referenceCount }) => {
  if (referenceCount === 0) return null;
  if (!lastBackup) {
    return (
      <p className="backup-status needs-backup">
        <TriangleAlert size={16} />まだファイルに保存していません。データはこのブラウザの中にしかありません
      </p>
    );
  }
  const elapsed = describeElapsedDays(lastBackup.exportedAt);
  if (hasChangesSinceBackup) {
    return (
      <p className="backup-status needs-backup">
        <TriangleAlert size={16} />最後にファイルに保存したのは{elapsed}です。そのあと変更があります
      </p>
    );
  }
  return (
    <p className="backup-status">
      <CircleCheck size={16} />最後にファイルに保存したのは{elapsed}です
    </p>
  );
};

const FileControls = ({ onExport, onImport, onCleanup, referenceCount, lastBackup, hasChangesSinceBackup }) => {
  return (
    // 毎回使う作業ではないため、ページの先頭を1段使わずにヘッダーの中にまとめる。
    // バックアップの状態は、データを守るために常に見えるところに残す
    <section className="file-bar" aria-labelledby="file-bar-title">
      <h2 id="file-bar-title" className="visually-hidden">データの保存と読み込み</h2>
      <div className="file-bar-actions">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onExport}
          disabled={referenceCount === 0}
          title={referenceCount === 0 ? '参考文献がありません' : 'すべての文献をJSONファイルに保存（バックアップ）'}
        >
          <Download size={16} />ファイルに保存（{referenceCount}件）
        </button>

        {/* display: none だとキーボードで選べないため、見た目だけ隠してラベルをボタンとして見せる */}
        <label className="file-input-label">
          <Upload size={16} />ファイルから読み込む
          <input
            type="file"
            accept=".json"
            onChange={onImport}
            className="visually-hidden"
          />
        </label>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onCleanup}
          disabled={referenceCount === 0}
          title={referenceCount === 0 ? '参考文献がありません' : '同じ文献の二重登録などを取り除く'}
        >
          <Eraser size={16} />二重登録を整理
        </button>

        <BackupStatus lastBackup={lastBackup} hasChangesSinceBackup={hasChangesSinceBackup} referenceCount={referenceCount} />
      </div>

      {/* 初めての人向けの説明は、必要なときに開けるようにして普段は画面を広く使う */}
      <details className="usage-tips">
        <summary>使い方</summary>
        <ul>
          <li>入力した内容は、このブラウザに自動で保存されます。別のPCやブラウザに移すときや控えを取るときは「ファイルに保存」を使い、「ファイルから読み込む」で戻します。</li>
          <li>文献は「文献を追加」から入力します。ISBNや論文名で書誌情報を取り込めます。論文のPDFや本の写真があれば「AIで資料から読み取る」も使えます。</li>
          <li>一覧の「引用」で本文中の引用を、「文献」で参考文献の1行をコピーします。</li>
          <li>一覧の左端でチェックした文献が、「参考文献一覧の出力」に提出用の形で並びます。</li>
          <li>同じ名前の読み仮名は「読み仮名をまとめて登録」で、チェックした文献の出版社などは「まとめて編集」で、一度に入力できます。</li>
          <li>同じ文献を2回登録してしまったときは「二重登録を整理」で取り除けます。</li>
        </ul>
      </details>
    </section>
  );
};

export default FileControls;
