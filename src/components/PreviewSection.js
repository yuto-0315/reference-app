import React, { useMemo, useState } from 'react';
import {
  formatReference, migrateReferenceData, addYearSuffixes, getSortReading, getPublicationYear,
  buildSortReadingLookup, isSortReadingMissing, getYearSuffixGroupKey
} from '../utils/formatters';
import { Copy, TriangleAlert } from 'lucide-react';

// 年のない文献（Webサイトなど）は、昇順・降順どちらでも最後に置く
const yearOf = (reference) => {
  const year = Number(getPublicationYear(reference));
  return Number.isFinite(year) && year > 0 ? year : null;
};

// localeCompare(b, 'ja') と同じ比べ方を使い回す（呼ぶたびに用意し直すと、件数が多いときに遅くなるため）
const jaCollator = new Intl.Collator('ja');

// 整形した1行は、文献と a,b,c が変わらない限り同じなので覚えておく。
// チェックを1つ変えるたびに、チェック済みの全件を整形し直さないようにする
const formattedCache = new WeakMap();
const formatWithSuffix = (reference, yearSuffix) => {
  const cached = formattedCache.get(reference);
  if (cached && cached.yearSuffix === yearSuffix) return cached.text;
  const text = formatReference({ ...migrateReferenceData(reference), yearSuffix });
  formattedCache.set(reference, { yearSuffix, text });
  return text;
};

// 提出用の参考文献一覧の並べ方（書き方の決まりで、著者名の五十音順か出版年の古い順のどちらかに統一する）
const ORDER_OPTIONS = [['author', '著者名順'], ['year', '出版年順']];

// 一覧でチェックした文献を、提出用の参考文献一覧の形式で並べて出力する
// （選ぶのは一覧のチェック、本文中の引用は一覧の「引用」に任せ、ここは出力だけに絞る）
const PreviewSection = ({ references, checkedReferences, onCopy }) => {
  // 参考文献一覧は著者名の五十音順に並べるのが基本なので、最初から著者名順にしておく
  const [order, setOrder] = useState('author');

  // a,b,c は一覧の「引用」と同じく登録済みの全文献で付ける（本文中の引用と参考文献一覧の記号を食い違わせない）
  const suffixById = useMemo(
    () => new Map(addYearSuffixes(references).map(ref => [ref.id, ref.yearSuffix || ''])),
    [references]
  );
  const readingLookup = useMemo(() => buildSortReadingLookup(references), [references]);
  // 削除・クリーンアップで消えた文献のIDがチェック状態に残っていても数えない
  const checkedOriginals = useMemo(() => references.filter(ref => checkedReferences.has(ref.id)), [references, checkedReferences]);
  const checkedList = useMemo(() => checkedOriginals.map(migrateReferenceData), [checkedOriginals]);
  const checkedCount = checkedList.length;

  // 出力欄より上の一覧やお知らせが変わるたびに、並べ替えと整形をし直さないよう、チェックや並び順が変わったときだけ作る
  const referenceListText = useMemo(() => {
    const originalById = new Map(checkedOriginals.map(ref => [ref.id, ref]));
    // 比べる値は先に1回ずつ求めておく（並べ替えの比較のたびに読み仮名を探し直さないように）
    const keyed = checkedList.map(ref => ({ ref, year: yearOf(ref), reading: getSortReading(ref, readingLookup) }));
    keyed.sort((a, b) => {
      const compareYear = () => (a.year ?? 0) - (b.year ?? 0);
      const compareReading = () => jaCollator.compare(a.reading, b.reading);
      if (order === 'year') {
        if ((a.year === null) !== (b.year === null)) return a.year === null ? 1 : -1;
        // 年が同じ場合は著者名で比べる
        return compareYear() || compareReading();
      }
      // 著者名が同じ場合は出版年で比べる
      return compareReading() || compareYear();
    });
    return keyed
      .map(({ ref }) => formatWithSuffix(originalById.get(ref.id), suffixById.get(ref.id) || ''))
      .join('\n');
  }, [checkedOriginals, checkedList, order, readingLookup, suffixById]);

  // 提出前に気づきたいこと：読み仮名がなく五十音順に並ばない文献と、a・b の組の一部だけを選んでいる文献
  const { missingReadingCount, partialSuffixCount } = useMemo(() => {
    const checkedIds = new Set(checkedList.map(ref => ref.id));
    // チェックした文献のうち a,b を付けた文献の組。組ごとに1回だけ調べる（全件×チェック数の比較をしない）
    const checkedGroups = new Set(checkedList.filter(ref => suffixById.get(ref.id)).map(getYearSuffixGroupKey));
    return {
      missingReadingCount: checkedList.filter(ref => isSortReadingMissing(ref, readingLookup)).length,
      partialSuffixCount: checkedGroups.size === 0 ? 0 : references.filter(ref =>
        suffixById.get(ref.id) && !checkedIds.has(ref.id) && checkedGroups.has(getYearSuffixGroupKey(ref))
      ).length
    };
  }, [references, checkedList, readingLookup, suffixById]);
  const showMissingReading = missingReadingCount > 0 && order === 'author';

  const renderBody = () => {
    if (references.length === 0) {
      return <p className="preview-empty">文献を登録すると、ここで提出用の参考文献一覧を作れます。</p>;
    }
    if (checkedCount === 0) {
      return (
        <p className="preview-empty">
          一覧の左端のチェックで文献を選ぶと、ここに提出用の形式で並びます。一覧の見出しのチェックで、表示中の文献をすべて選べます。
        </p>
      );
    }
    return (
      <>
        {checkedCount > 1 && (
          <div className="sort-controls output-order" role="group" aria-labelledby="output-order-label">
            <span className="sort-label" id="output-order-label">並び順</span>
            {ORDER_OPTIONS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`sort-btn ${order === value ? 'active' : ''}`}
                aria-pressed={order === value}
                onClick={() => setOrder(value)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {(showMissingReading || partialSuffixCount > 0) && (
          <ul className="preview-warnings">
            {showMissingReading && (
              <li>
                <TriangleAlert size={16} />
                読み仮名のない文献が{missingReadingCount}件あり、五十音順の位置がずれることがあります。一覧の「読み仮名をまとめて登録」から登録できます。
              </li>
            )}
            {partialSuffixCount > 0 && (
              <li>
                <TriangleAlert size={16} />
                同じ著者・同じ年の文献のうち{partialSuffixCount}件を選んでいないため、a・b などの記号が飛んでいます。本文で使わない文献なら、一覧から削除すると記号が付け直されます。
              </li>
            )}
          </ul>
        )}
        <div className="preview-area" tabIndex={0} role="region" aria-label="提出用の参考文献一覧">
          {referenceListText}
        </div>
        <button
          type="button"
          className="btn btn-accent preview-copy"
          onClick={() => onCopy(referenceListText, '参考文献一覧をコピーしました')}
        >
          <Copy size={16} />参考文献一覧をコピー（{checkedCount}件）
        </button>
      </>
    );
  };

  return (
    <>
      <h2 className="section-title" id="output-title" tabIndex={-1}>参考文献一覧の出力</h2>
      <p className="preview-lead">
        {checkedCount > 0 ? `一覧でチェックした${checkedCount}件を、提出用の形式で並べています。` : '一覧でチェックした文献を、提出用の形式で並べます。'}
      </p>
      {renderBody()}
    </>
  );
};

export default PreviewSection;
