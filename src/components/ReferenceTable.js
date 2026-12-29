import React, { useState, useMemo, useCallback, useRef } from 'react';
import CitationPopover from './CitationPopover';
import { toDoiHref, toSafeHref } from '../utils/safeUrl';
import { formatCitation, formatReference, migrateReferenceData, addYearSuffixes, getSortReading, getPublicationYear, buildSortReadingLookup, REFERENCE_TYPES } from '../utils/formatters';
import { collectReadingGroups } from '../utils/bulkEdit';
import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpDown, BookText, CopyPlus, ExternalLink, Languages, ListChecks, Pencil, Plus, Quote, ScanText, TriangleAlert, Trash2 } from 'lucide-react';

// 著者・団体・作曲者の名前と読み、書誌情報をまとめた検索対象テキスト
const titleOf = (ref) => ref.title || '（タイトルなし）';

const getSearchableText = (migratedRef) => {
  const people = [
    ...(migratedRef.authors || []),
    ...(migratedRef.originalAuthors || []),
    ...(migratedRef.originalAuthorsEnglish || []),
  ];
  return [
    // 姓名を続けて入力しても見つかるよう、連結した氏名も含める
    ...people.flatMap(person => [`${person.lastName || ''}${person.firstName || ''}`, person.reading]),
    migratedRef.organization,
    migratedRef.organizationReading,
    migratedRef.composer,
    migratedRef.title,
    migratedRef.publisher,
    migratedRef.journalName,
    getPublicationYear(migratedRef),
  ].filter(Boolean).join('\n').toLowerCase();
};

// 著者名順の並べ替えに使う読み仮名が未登録か（英語文献は姓の綴りで並ぶので対象外）
const isReadingMissing = (migratedRef) => {
  const type = migratedRef.type;
  if (type.startsWith('english-')) return false;
  if (type === 'organization-book' || type === 'website') return !migratedRef.organizationReading;
  if (type === 'translation') {
    // 原著者が未登録の場合も、並べ替えの手がかりがないため未登録として示す
    return !migratedRef.originalAuthors?.[0]?.reading;
  }
  // 作曲者だけの楽譜などは読み仮名の入力欄がないため、著者がいる場合に限って見る
  if (migratedRef.authors && migratedRef.authors.length > 0) return !migratedRef.authors[0].reading;
  return false;
};

// DOI があれば DOI のリンク、なければ URL。http(s) 以外のURLはリンクにしない
const getExternalLink = (ref) => toDoiHref(ref.doi) || toSafeHref(ref.url);

// 文献ごとの表示・検索・並べ替え用の値は、文献が変わらない限り同じなので覚えておく。
// 2000件ほど登録すると、1文字検索するたびに全件を計算し直すだけで目に見えて遅くなるため。
// キーは文献のオブジェクトなので、文献が書き換わる・消えると自然に捨てられる
const derivedCache = new WeakMap();
const deriveRow = (ref) => {
  let derived = derivedCache.get(ref);
  if (!derived) {
    const migratedRef = migrateReferenceData(ref);
    derived = {
      migratedRef,
      searchableText: getSearchableText(migratedRef),
      isMissingReading: isReadingMissing(migratedRef),
      externalLink: getExternalLink(ref),
      year: Number(getPublicationYear(migratedRef)) || 0
    };
    derivedCache.set(ref, derived);
  }
  return derived;
};

// localeCompare(b, 'ja') は呼ぶたびに比べ方を用意し直すため、件数が多いと並べ替えだけで遅くなる。
// 同じ比べ方（結果は localeCompare と同じ）を使い回す
const jaCollator = new Intl.Collator('ja');

// 一度に表示する行の数。2000件ほどを一度に表示すると、開いたときや検索語を消すたびに1秒近く固まるため、
// 卒業論文の文献数（多くても数百件）なら足りる件数で区切り、続きはボタンで表示する
const ROW_PAGE_SIZE = 200;

// 1行分。チェックや入力画面の開閉のたびに2000行すべてを作り直すと1回に数百ミリ秒かかるため、
// 表示に関わる値（文献・チェック・強調・引用の入力欄）が変わった行だけを描き直す
const ReferenceRow = React.memo(({ reference: ref, isChecked, isRecentlyUpdated, isCitationOpen, actions }) => {
  const { migratedRef, isMissingReading, externalLink } = deriveRow(ref);
  const rowTitle = isMissingReading ? '読み仮名が未登録です。正しく並べ替えるために編集して読み仮名を入力してください。' : '';

  return (
    <tr
      id={`reference-row-${ref.id}`}
      className={[
        isMissingReading && 'row-missing-reading',
        isRecentlyUpdated && 'row-recently-updated'
      ].filter(Boolean).join(' ')}
      title={rowTitle}
    >
      <td style={{ textAlign: 'center' }}>
        <input
          type="checkbox"
          checked={isChecked}
          onChange={() => actions.toggleCheck(ref.id)}
          aria-label={`「${ref.title}」を参考文献一覧に含める`}
        />
      </td>
      <td className="author-cell">
        <div className="author-name">
          {migratedRef.type === 'translation' ? (
            // 翻訳書の場合は原語表記の原著者を表示
            migratedRef.originalAuthorsEnglish?.length > 0 ? (
              migratedRef.originalAuthorsEnglish.map((author, index) => (
                <div key={index} className="author-entry">
                  <div className="author-name-text">
                    {author.lastName}, {author.firstName}
                  </div>
                </div>
              ))
            ) : migratedRef.originalAuthors?.length > 0 ? (
              migratedRef.originalAuthors.map((author, index) => (
                <div key={index} className="author-entry">
                  <div className="author-name-text">
                    {author.lastName}{author.firstName}
                  </div>
                </div>
              ))
            ) : (
              <div className="author-entry">
                <div className="author-name-text">
                  {migratedRef.originalAuthorLastName || '-'}
                </div>
              </div>
            )
          ) : (migratedRef.type === 'organization-book' || migratedRef.type === 'website') ? (
            <div className="author-entry">
              <div className="author-name-text">
                {migratedRef.organization || '-'}
              </div>
              {migratedRef.organizationReading && (
                <div className="author-reading">({migratedRef.organizationReading})</div>
              )}
            </div>
          ) : migratedRef.authors?.length > 0 ? (
            migratedRef.authors.map((author, index) => (
              <div key={index} className="author-entry">
                <div className="author-name-text">
                  {author.lastName}{author.firstName}
                </div>
                {author.reading && (
                  <div className="author-reading">({author.reading})</div>
                )}
              </div>
            ))
          ) : (
            <div className="author-entry">
              <div className="author-name-text">
                {migratedRef.composer || migratedRef.organization || '-'}
              </div>
            </div>
          )}
        </div>
        {/* 行の色だけに頼らず、文字でも未登録であることを示す */}
        {isMissingReading && (
          <div className="missing-reading-note">
            <TriangleAlert size={14} />読み仮名未登録
            {/* 未登録に気づいたその場から、同じ名前の文献ごとまとめて登録できるようにする */}
            <button type="button" className="missing-reading-action" onClick={actions.openReadingBulk}>まとめて登録</button>
          </div>
        )}
      </td>
      {/* 出版社・雑誌名とリンクは書名の補足なので、別の列にせず書名の下に控えめに出す */}
      <td className="title-cell">
        <div className="title-text">{ref.title}</div>
        {(ref.publisher || ref.journalName || externalLink) && (
          <div className="title-meta">
            {(ref.publisher || ref.journalName) && <span>{ref.publisher || ref.journalName}</span>}
            {externalLink && (
              <a
                href={externalLink}
                target="_blank"
                rel="noopener noreferrer"
                className="external-link"
                aria-label={toDoiHref(ref.doi) ? `「${titleOf(ref)}」のDOI ${ref.doi} を新しいタブで開く` : `「${titleOf(ref)}」のリンクを新しいタブで開く`}
              >
                <ExternalLink size={14} />{toDoiHref(ref.doi) ? 'DOI' : 'リンク'}
              </a>
            )}
          </div>
        )}
      </td>
      <td className="year-cell">
        {(() => {
          let yearDisplay;
          if (migratedRef.type === 'translation') {
            // 翻訳書の場合は「原著出版年(翻訳書出版年)」で表示
            if (ref.yearSuffix) {
              yearDisplay = `${migratedRef.originalYear || ''}(${ref.year || ''}${ref.yearSuffix})`;
            } else {
              yearDisplay = `${migratedRef.originalYear || ''}(${ref.year || ''})`;
            }
          } else if (migratedRef.type === 'website') {
            // Webサイトは最終閲覧日とサフィックスを表示
            const date = ref.accessDate || '-';
            yearDisplay = ref.yearSuffix ? `${date} (${ref.yearSuffix})` : date;
          } else {
            yearDisplay = `${getPublicationYear(ref) || ''}${ref.yearSuffix || ''}`;
          }
          return yearDisplay;
        })()}
      </td>
      <td className="actions-cell">
      {isCitationOpen && (
          <CitationPopover
            reference={ref}
            onCopy={actions.copy}
            onClose={actions.closeCitation}
          />
        )}
        <div className="action-buttons">
          {/* よく使うコピーは文字付きで大きく、編集・複製・削除は見慣れたアイコンだけにして行の高さを抑える */}
          <div className="action-row">
            <button
              onClick={() => actions.copyFormatted(migratedRef, 'citation')}
              className="btn btn-sm btn-accent"
              title="引用形式でコピー(割注)"
              aria-label={`「${titleOf(ref)}」の引用（割注）をコピー`}
              aria-haspopup={migratedRef.type === 'website' ? undefined : 'dialog'}
              aria-expanded={migratedRef.type === 'website' ? undefined : isCitationOpen}
              data-citation-trigger={ref.id}
            >
              <Quote size={14} />引用
            </button>
            <button
              onClick={() => actions.copyFormatted(migratedRef, 'reference')}
              className="btn btn-sm btn-accent"
              title="参考文献形式でコピー"
              aria-label={`「${titleOf(ref)}」の参考文献の形式をコピー`}
            >
              <BookText size={14} />文献
            </button>
          </div>
          <div className="action-row">
            <button
              onClick={() => actions.edit(migratedRef)}
              className="btn btn-sm btn-secondary btn-icon"
              title="編集"
              aria-label={`「${titleOf(ref)}」を編集`}
            >
              <Pencil size={16} className="icon-alone" />
            </button>
            <button
              onClick={() => actions.duplicate(migratedRef)}
              className="btn btn-sm btn-secondary btn-icon"
              title="複製（この文献の内容から、似た文献を追加する）"
              aria-label={`「${titleOf(ref)}」を複製して、似た文献を追加する`}
            >
              <CopyPlus size={16} className="icon-alone" />
            </button>
            <button
              onClick={() => actions.deleteAndKeepFocus(ref.id)}
              className="btn btn-sm btn-danger btn-icon"
              title="削除（あとから元に戻せます）"
              aria-label={`「${titleOf(ref)}」を削除`}
              data-delete-for={ref.id}
            >
              <Trash2 size={16} className="icon-alone" />
            </button>
          </div>
        </div>
      </td>
    </tr>
  );
});

const ReferenceTable = ({
  references, onAdd, onAiImport, onEdit, onDelete, onCopy, onToggleCheck, onSetChecks, checkedReferences, onClearChecks, onBulkCheck,
  onOpenReadingBulk, onOpenBulkEdit, onDuplicate, recentlyUpdatedId, onShowOutput
}) => {
  // 削除した文献のチェックが残っていても数えない
  const checkedCount = references.filter(ref => checkedReferences.has(ref.id)).length;
  const missingReadingNameCount = useMemo(() => collectReadingGroups(references).filter(group => group.isMissing).length, [references]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showOnlyMissingReading, setShowOnlyMissingReading] = useState(false);
  const [sortBy, setSortBy] = useState('year'); // 'year', 'reading', 'title'
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc', 'desc'
  const [bulkSelectType, setBulkSelectType] = useState('');

  // 登録されている文献の種類だけを「この種類だけ選ぶ」の候補にする。
  // 選んでいた種類の文献がすべて削除されたら未選択に戻す（押すと全部のチェックが外れてしまうため）
  const typeCounts = useMemo(() => {
    const counts = new Map();
    references.forEach(ref => {
      const type = migrateReferenceData(ref).type;
      counts.set(type, (counts.get(type) || 0) + 1);
    });
    return counts;
  }, [references]);
  const availableTypes = Object.keys(REFERENCE_TYPES).filter(type => typeCounts.has(type));
  const effectiveBulkSelectType = availableTypes.includes(bulkSelectType) ? bulkSelectType : '';
  const selectOnlyType = () => {
    const ids = references.filter(ref => migrateReferenceData(ref).type === effectiveBulkSelectType).map(ref => ref.id);
    onBulkCheck(ids, REFERENCE_TYPES[effectiveBulkSelectType]);
  };

  // 同一著者・同一年の文献にアルファベットサフィックスを付与
  // 検索で絞り込んだ一覧ではなく全件で計算しないと、検索するたびにa,b,cが変わってしまう
  // a,b,c を付け直しても中身が変わらない文献は前と同じオブジェクトを使い、その行を描き直さずに済ませる
  const suffixCacheRef = useRef(new WeakMap());
  const suffixedReferenceById = useMemo(() => {
    const cache = suffixCacheRef.current;
    return new Map(addYearSuffixes(references).map((suffixed, index) => {
      const original = references[index];
      const cached = cache.get(original);
      if (cached && cached.yearSuffix === suffixed.yearSuffix && cached.displayYear === suffixed.displayYear) {
        return [suffixed.id, cached];
      }
      cache.set(original, suffixed);
      return [suffixed.id, suffixed];
    }));
  }, [references]);

  const readingLookup = useMemo(() => buildSortReadingLookup(references), [references]);

  // 検索とソート機能（a,b,c を付けた文献を返す）
  const filteredAndSortedReferences = useMemo(() => {
    // 「山田 1996」のように空白で区切った語は、すべてを含む文献を探す（全角の空白も区切りとして扱う）
    const searchWords = searchTerm.toLowerCase().split(/[\s　]+/).filter(Boolean);
    const filtered = references
      .map(ref => suffixedReferenceById.get(ref.id))
      .filter(ref => {
        if (!ref) return false;
        const { isMissingReading, searchableText } = deriveRow(ref);
        if (showOnlyMissingReading && !isMissingReading) return false;
        return searchWords.every(word => searchableText.includes(word));
      });
    // 並べ替えのたびに読み仮名を探し直さないよう、比べる値を先に1回ずつ求めておく
    const keyed = filtered.map(ref => {
      const { migratedRef, year } = deriveRow(ref);
      return {
        ref,
        year,
        reading: sortBy === 'title' ? '' : getSortReading(migratedRef, readingLookup),
        // 手で編集したJSONで数値が入っていても落ちないよう、文字列にして比べる
        title: sortBy === 'title' ? String(ref.title || '') : ''
      };
    });

    // ソート処理
    keyed.sort((a, b) => {
      let compareValue = 0;

      switch (sortBy) {
        case 'year': {
          // 年のない文献（Webサイトなど）は、昇順・降順どちらでも最後に置く
          if ((a.year === 0) !== (b.year === 0)) return a.year === 0 ? 1 : -1;
          // 年が同じ場合は読み仮名で比較（第二ソートキー）
          compareValue = a.year - b.year || jaCollator.compare(a.reading, b.reading);
          break;
        }
        case 'reading':
          // 筆頭著者の読み仮名または姓で比較、団体出版本・Webサイトの場合は団体名
          compareValue = jaCollator.compare(a.reading, b.reading);
          break;
        case 'title':
          compareValue = jaCollator.compare(a.title, b.title);
          break;
        default:
          compareValue = 0;
      }

      return sortOrder === 'asc' ? compareValue : -compareValue;
    });

    return keyed.map(item => item.ref);
  }, [references, suffixedReferenceById, readingLookup, searchTerm, showOnlyMissingReading, sortBy, sortOrder]);

  // 検索・絞り込み・並べ替えを変えたら、表示する行数を最初に戻す（一覧を出し直すたびに全件を作り直さないように）
  const listKey = [searchTerm, showOnlyMissingReading, sortBy, sortOrder].join('\n');
  const [rowLimit, setRowLimit] = useState({ listKey, limit: ROW_PAGE_SIZE });
  const renderLimit = rowLimit.listKey === listKey ? rowLimit.limit : ROW_PAGE_SIZE;
  const visibleReferences = filteredAndSortedReferences.slice(0, renderLimit);
  const hiddenRowCount = filteredAndSortedReferences.length - visibleReferences.length;
  const showMoreRows = (count) => {
    const firstNewRow = filteredAndSortedReferences[visibleReferences.length];
    setRowLimit({ listKey, limit: visibleReferences.length + count });
    // 押したボタンが消えてもキーボードの位置を見失わないよう、新しく出た最初の行へフォーカスを移す
    requestAnimationFrame(() => {
      if (firstNewRow) document.getElementById(`reference-row-${firstNewRow.id}`)?.querySelector('input')?.focus();
    });
  };

  const isFiltered = searchTerm.trim() !== '' || showOnlyMissingReading;
  const allVisibleChecked = filteredAndSortedReferences.length > 0 && filteredAndSortedReferences.every(ref => checkedReferences.has(ref.id));
  const someVisibleChecked = filteredAndSortedReferences.some(ref => checkedReferences.has(ref.id));

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const getSortIcon = (field) => {
    // 矢印は読み上げないため、並び順は文字でも伝える
    if (sortBy !== field) return <ArrowUpDown size={14} className="sort-icon" />;
    return sortOrder === 'asc'
      ? <><ArrowUp size={14} className="sort-icon" /><span className="visually-hidden">（昇順）</span></>
      : <><ArrowDown size={14} className="sort-icon" /><span className="visually-hidden">（降順）</span></>;
  };

  // ページを指定する引用は、ボタンの下に開く入力欄で完成形を確かめてからコピーする
  const [citationTargetId, setCitationTargetId] = useState(null);
  const closeCitationPopover = useCallback(({ restoreFocus }) => {
    const triggerId = citationTargetId;
    setCitationTargetId(null);
    // キーボードで操作していた人が、押したボタンの位置を見失わないようにする
    if (restoreFocus) document.querySelector(`[data-citation-trigger="${triggerId}"]`)?.focus();
  }, [citationTargetId]);

  // 削除したボタンと一緒にフォーカスが消えないよう、次の行（最後なら前の行）の削除ボタンへ移す
  const deleteAndKeepFocus = (id) => {
    const index = filteredAndSortedReferences.findIndex(ref => ref.id === id);
    const neighbor = filteredAndSortedReferences[index + 1] || filteredAndSortedReferences[index - 1];
    onDelete(id);
    requestAnimationFrame(() => {
      const target = neighbor && document.querySelector(`[data-delete-for="${neighbor.id}"]`);
      // 最後の1件を消すと一覧も検索欄もなくなるので、次の操作になる「文献を追加」へ移す
      (target || document.querySelector('.search-input') || document.querySelector('[data-add-reference]'))?.focus();
    });
  };

  const copyFormatted = (ref, type) => {
    // 同一著者・同一年の文献に対してアルファベットサフィックスを付与
    const refWithSuffix = suffixedReferenceById.get(ref.id) || ref;
    if (type === 'citation') {
      // Webサイトの引用にはページがないため、そのままコピーする
      if (ref.type === 'website') {
        const text = formatCitation(refWithSuffix, '');
        onCopy(text, `引用をコピーしました\n${text}`);
        return;
      }
      setCitationTargetId(current => (current === ref.id ? null : ref.id));
      return;
    }
    onCopy(formatReference(refWithSuffix), '参考文献をコピーしました');
  };

  // 行には変わらない関数を渡し（中身は最新の処理を呼ぶ）、関数が作り直されただけで全行を描き直さないようにする
  const latestHandlersRef = useRef(null);
  latestHandlersRef.current = { onToggleCheck, onOpenReadingBulk, onCopy, onEdit, onDuplicate, copyFormatted, deleteAndKeepFocus, closeCitationPopover };
  const rowActions = useMemo(() => ({
    toggleCheck: (id) => latestHandlersRef.current.onToggleCheck(id),
    openReadingBulk: () => latestHandlersRef.current.onOpenReadingBulk(),
    copy: (text, message) => latestHandlersRef.current.onCopy(text, message),
    copyFormatted: (ref, type) => latestHandlersRef.current.copyFormatted(ref, type),
    edit: (ref) => latestHandlersRef.current.onEdit(ref),
    duplicate: (ref) => latestHandlersRef.current.onDuplicate(ref),
    deleteAndKeepFocus: (id) => latestHandlersRef.current.deleteAndKeepFocus(id),
    closeCitation: (options) => latestHandlersRef.current.closeCitationPopover(options)
  }), []);

  return (
    <section className="reference-table-container" aria-labelledby="reference-table-title">
      {/* 文献を増やす2つの方法（入力して追加・AIで読み取る）を、一覧の見出しの横にまとめる */}
      <div className="list-heading-row">
        <h2 className="section-title" id="reference-table-title">
          登録した参考文献<span className="list-heading-count">{references.length}件</span>
        </h2>
        <div className="list-heading-actions">
          <button type="button" className="btn btn-secondary" onClick={onAiImport}>
            <ScanText size={16} />AIで資料から読み取る
          </button>
          <button type="button" className="btn btn-primary" onClick={onAdd} data-add-reference>
            <Plus size={16} />文献を追加
          </button>
        </div>
      </div>

      {references.length > 0 && (
        <>
          <div className="table-controls">
            <div className="search-container">
              <input
                type="search"
                placeholder="著者名・タイトル・年などで検索"
                title="空白で区切ると、すべての語を含む文献を探します"
                aria-label="参考文献を検索"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && searchTerm) {
                    e.stopPropagation();
                    setSearchTerm('');
                  }
                }}
                className="search-input"
              />
            </div>

            <div className="sort-controls" role="group" aria-labelledby="list-sort-label">
              <span className="sort-label" id="list-sort-label">並べ替え</span>
              {[['reading', '著者名'], ['year', '発行年'], ['title', 'タイトル']].map(([field, label]) => (
                <button
                  key={field}
                  type="button"
                  className={`sort-btn ${sortBy === field ? 'active' : ''}`}
                  aria-pressed={sortBy === field}
                  onClick={() => handleSort(field)}
                >
                  {label}{getSortIcon(field)}
                </button>
              ))}
            </div>
          </div>

          <div className="table-info">
            <span className="table-filter">
              {isFiltered ? `${references.length}件中${filteredAndSortedReferences.length}件を表示` : `${references.length}件すべてを表示`}
              <label className="table-filter-toggle">
                <input
                  type="checkbox"
                  checked={showOnlyMissingReading}
                  onChange={(e) => setShowOnlyMissingReading(e.target.checked)}
                />
                読み仮名が未登録の文献だけ表示
              </label>
            </span>
            <button type="button" className="btn btn-secondary btn-small" onClick={onOpenReadingBulk}>
              <Languages size={14} />読み仮名をまとめて登録
              {missingReadingNameCount > 0 && <span className="count-badge">未登録の名前 {missingReadingNameCount}</span>}
            </button>
          </div>

          {/* チェック（＝参考文献一覧に出す文献）にかかわる操作を、チェックする表のすぐ上にまとめる */}
          <div className="selection-bar" role="group" aria-label="チェックした文献の操作">
            <span className="selection-count" aria-live="polite">
              {checkedCount > 0 ? `${checkedCount}件をチェック中` : 'チェックした文献はありません'}
            </span>
            {/* 選んだ瞬間に反映すると、矢印キーで候補を移るたびにチェックが変わってしまうため、ボタンで確定する */}
            <span className="type-select-group">
              <select
                className="type-select"
                aria-label="チェックする文献の種類"
                value={effectiveBulkSelectType}
                onChange={(e) => setBulkSelectType(e.target.value)}
              >
                <option value="">種類を選ぶ…</option>
                {availableTypes.map(type => (
                  <option key={type} value={type}>{REFERENCE_TYPES[type]}（{typeCounts.get(type)}件）</option>
                ))}
              </select>
              <button type="button" className="btn btn-small btn-secondary" onClick={selectOnlyType} disabled={!effectiveBulkSelectType}>
                この種類だけチェック
              </button>
            </span>
            {checkedCount > 0 && (
              <>
                <button
                  type="button"
                  className="btn btn-small btn-secondary"
                  onClick={() => {
                    onClearChecks();
                    // 押したボタンは消えるので、同じ並びの種類の選択へフォーカスを移す
                    requestAnimationFrame(() => document.querySelector('.type-select')?.focus());
                  }}
                >
                  チェックをすべて外す
                </button>
                {/* 「何をまとめて変えるか」より先に「どれを」を選んでもらう（チェックしてから押す） */}
                <button type="button" className="btn btn-small btn-secondary" onClick={onOpenBulkEdit}>
                  <ListChecks size={14} />チェックした{checkedCount}件をまとめて編集
                </button>
                {/* 画面が狭く出力欄が一覧の下に回ったときだけ表示する（広い画面では出力欄がすぐ横にある） */}
                <button type="button" className="btn btn-small btn-secondary show-output-button" onClick={onShowOutput}>
                  <ArrowDownToLine size={14} />参考文献一覧の出力を見る
                </button>
              </>
            )}
          </div>
        </>
      )}

      {references.length === 0 ? (
        <div className="empty-table">
          <p className="empty-table-title">まだ参考文献がありません</p>
          <p>「文献を追加」から入力するか、「AIで資料から読み取る」で論文のPDFや本の写真から登録できます。以前に保存したファイルがあれば、上の「ファイルから読み込む」で戻せます。</p>
        </div>
      ) : (
      <div className="table-wrapper">
        <table className="reference-table">
          <thead>
            <tr>
              <th style={{ width: '40px', textAlign: 'center' }}>
                {/* 検索や絞り込みで見えていない文献まで勝手にチェックしないよう、表示中の文献だけを対象にする */}
                <input
                  type="checkbox"
                  ref={(element) => {
                    if (element) element.indeterminate = someVisibleChecked && !allVisibleChecked;
                  }}
                  checked={allVisibleChecked}
                  disabled={filteredAndSortedReferences.length === 0}
                  // 1件ずつ切り替えると、件数が多いときにチェックの集まりを件数分作り直して固まるため、まとめて変える
                  onChange={(e) => onSetChecks(filteredAndSortedReferences.map(ref => ref.id), e.target.checked)}
                  aria-label={isFiltered ? '表示中の文献をすべて参考文献一覧に含める／外す' : 'すべての文献を参考文献一覧に含める／外す'}
                />
              </th>
              <th>著者</th>
              <th>タイトル</th>
              <th>発行年</th>
              <th><span className="visually-hidden">操作</span></th>
            </tr>
          </thead>
          <tbody>
            {visibleReferences.map(ref => (
              <ReferenceRow
                key={ref.id}
                reference={ref}
                isChecked={checkedReferences.has(ref.id)}
                isRecentlyUpdated={ref.id === recentlyUpdatedId}
                isCitationOpen={citationTargetId === ref.id}
                actions={rowActions}
              />
            ))}
          </tbody>
        </table>
      </div>

      )}

      {hiddenRowCount > 0 && (
        <div className="table-more">
          <span className="table-more-count">{visibleReferences.length}件を表示中（残り{hiddenRowCount}件）</span>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => showMoreRows(ROW_PAGE_SIZE)}>
            続きの{Math.min(ROW_PAGE_SIZE, hiddenRowCount)}件を表示
          </button>
          {hiddenRowCount > ROW_PAGE_SIZE && (
            <button type="button" className="btn btn-secondary btn-small" onClick={() => showMoreRows(hiddenRowCount)}>
              残りをすべて表示
            </button>
          )}
        </div>
      )}

      {references.length > 0 && filteredAndSortedReferences.length === 0 && (
        <div className="empty-table">
          {showOnlyMissingReading
            ? '読み仮名が未登録の文献はありません（検索語を入れている場合は、その中に未登録がありません）。'
            : `「${searchTerm}」に一致する参考文献はありません。著者名・タイトル・出版社・発行年などで探せます。`}
        </div>
      )}
    </section>
  );
};

export default ReferenceTable;
