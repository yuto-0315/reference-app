import React, { useRef } from 'react';
import { X } from 'lucide-react';
import useDialog from '../hooks/useDialog';
import SideNav from './SideNav';
import { CHANGELOG, CHANGE_TYPE_LABELS } from '../utils/changelog';

// 変更の分類を、利用者にとっての大きさの順に並べる（新しくできること → 良くなったこと → 直ったこと）
const TYPE_ORDER = ['breaking', 'security', 'feature', 'improvement', 'fix'];

// 時刻を付けないとUTCとして解釈され、日本より西のタイムゾーンでは前日になる
export const formatReleaseDate = (isoDate) => new Date(`${isoDate}T00:00:00`).toLocaleDateString('ja-JP', {
  year: 'numeric',
  month: 'long',
  day: 'numeric'
});

// 「1.3.4.1」の点は id に使えるが、CSS のセレクタで扱いやすいようにハイフンにする
const releaseId = (version) => `release-${version.replace(/\./g, '-')}`;

const groupByType = (changes) => TYPE_ORDER
  .map(type => ({ type, items: changes.filter(change => change.type === type) }))
  .filter(group => group.items.length > 0);

// これまでのすべての変更を、新しい版から順に続けて読めるようにする
const ChangelogModal = ({ onClose }) => {
  const dialogRef = useDialog(true, onClose);
  const bodyRef = useRef(null);
  // 版が多いため、版の目次を左に置いて、見たい版へすぐ移れるようにする（日付は短く）
  const navItems = CHANGELOG.map(release => ({
    id: releaseId(release.version),
    label: `v${release.version}`,
    meta: release.date.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, '$1/$2/$3')
  }));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal-content changelog-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="changelog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="changelog-title" tabIndex={-1} data-autofocus>変更履歴</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="閉じる"><X size={20} /></button>
        </div>
        <div className="dialog-columns">
        <SideNav label="版の目次" items={navItems} scrollContainerRef={bodyRef} />
        <div className="modal-body" ref={bodyRef}>
          {CHANGELOG.map(release => (
            <section
              key={release.version}
              id={releaseId(release.version)}
              tabIndex={-1}
              className="changelog-release"
              aria-labelledby={`${releaseId(release.version)}-title`}
            >
              <h3 id={`${releaseId(release.version)}-title`} className="changelog-release-heading">
                <span>{formatReleaseDate(release.date)}</span>
                <span className="changelog-version-chip">v{release.version}</span>
              </h3>
              {groupByType(release.changes).map(group => (
                <div key={group.type} className="changelog-group">
                  <h4 className="changelog-group-label">{CHANGE_TYPE_LABELS[group.type] || group.type}</h4>
                  <ul className="changelog-list">
                    {group.items.map((change, index) => <li key={index}>{change.description}</li>)}
                  </ul>
                </div>
              ))}
            </section>
          ))}
        </div>
        </div>
      </div>
    </div>
  );
};

export default ChangelogModal;
