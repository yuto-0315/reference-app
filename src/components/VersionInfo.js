import React, { useState, useEffect } from 'react';
import packageInfo from '../../package.json';
import UpdateGuideModal from './UpdateGuideModal';
import ChangelogModal, { formatReleaseDate } from './ChangelogModal';
import { CHANGELOG } from '../utils/changelog';
import { History } from 'lucide-react';
import { LocalErrorBoundary } from './ErrorBoundary';

const STORAGE_KEY = 'referenceApp:lastSeenVersion';

const VersionInfo = () => {
  // 版が上がったときに自動で開く「アップデートのお知らせ」
  const [showChangelog, setShowChangelog] = useState(false);
  // 自分で開く、これまでのすべての変更履歴
  const [showHistory, setShowHistory] = useState(false);

  // 更新日は変更履歴の最新版から取り、日付の書き換え忘れを防ぐ
  const updateDate = formatReleaseDate(CHANGELOG[0].date);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      // ?changelog または ?update 付きで開いたときは常に表示する
      // （SNS で共有したリンクに付く ?fbclid= などでは表示しない）
      const force = params.has('changelog') || params.has('update');

      const lastSeen = localStorage.getItem(STORAGE_KEY);
      const current = packageInfo.version;

      if (force) {
        setShowChangelog(true);
        return;
      }

      if (!lastSeen || lastSeen !== current) {
        setShowChangelog(true);
      }
    } catch (e) {
      // ignore storage errors
      setShowChangelog(true);
    }
  }, []);

  const handleClose = () => {
    try {
      localStorage.setItem(STORAGE_KEY, packageInfo.version);
    } catch (e) {
      // ignore
    }
    setShowChangelog(false);
  };

  return (
    <>
      <div className="version-info">
        {/* キーボードでも開けるよう、div ではなく button にする */}
        <button type="button" className="version-badge" onClick={() => setShowHistory(true)}>
          <span className="version-label">v{packageInfo.version}</span>
          <span className="update-date">最終更新: {updateDate}</span>
          <span className="changelog-hint"><History size={14} />変更履歴</span>
        </button>
      </div>
      
      {/* お知らせや変更履歴が表示できなくても、アプリの作業は続けられるようにする */}
      {showChangelog && (
        <LocalErrorBoundary label="アップデートのお知らせ" onClose={handleClose}>
          <UpdateGuideModal isOpen onClose={handleClose} />
        </LocalErrorBoundary>
      )}
      {showHistory && (
        <LocalErrorBoundary label="変更履歴" onClose={() => setShowHistory(false)}>
          <ChangelogModal onClose={() => setShowHistory(false)} />
        </LocalErrorBoundary>
      )}
    </>
  );
};

export default VersionInfo;
