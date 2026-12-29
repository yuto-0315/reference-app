// 同じブラウザの2つのタブで開いているときに、別のタブの変更を消さずに合わせる
import { validateAndCleanData } from './dataUtils';

// キーの順番が違っても同じ内容なら同じとみなせるよう、キーを並べ替えて文字列にする
const canonical = (value) => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().filter(key => value[key] !== undefined).map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
};

export const isSameReference = (a, b) => a === b || (Boolean(a) && Boolean(b) && canonical(a) === canonical(b));

const timeOf = (reference) => Date.parse(reference?.updatedAt || reference?.createdAt || '') || 0;

/**
 * 三方向で合わせる。
 * base：このタブが最後に保存した（または読み込んだ）内容
 * ours：このタブのいまの内容
 * theirs：いま保存されている内容（別のタブが保存したもの）
 * - 片方だけが変えた文献は、変えた側の内容にする
 * - 両方で変えた文献は、更新日時の新しいほうにする
 * - 片方が削除し、もう片方が編集した文献は、編集を捨てないよう残す
 * - 両方で追加した文献は、どちらも残す
 * 中身が同じ文献は ours のオブジェクトをそのまま使う（一覧の行を描き直さずに済むように）
 * 並び順は保存されている順（theirs）に合わせ、このタブにしかない文献を後ろに足す。
 * タブごとの並びを残すと、互いに「自分の並び」で保存し直して、保存が止まらなくなるため
 * @returns {Array} 合わせた一覧
 */
export const mergeReferenceLists = (base, ours, theirs) => {
  const baseById = new Map((base || []).map(ref => [ref.id, ref]));
  const oursById = new Map((ours || []).map(ref => [ref.id, ref]));
  const theirsById = new Map((theirs || []).map(ref => [ref.id, ref]));
  const merged = [];

  (theirs || []).forEach(theirRef => {
    const baseRef = baseById.get(theirRef.id);
    const ourRef = oursById.get(theirRef.id);
    const theyChanged = !baseRef || !isSameReference(theirRef, baseRef);
    if (!ourRef) {
      // このタブで削除したもの。別のタブで追加・編集されていなければ、削除のままにする
      if (theyChanged) merged.push(theirRef);
      return;
    }
    if (isSameReference(ourRef, theirRef)) {
      merged.push(ourRef);
      return;
    }
    const weChanged = !baseRef || !isSameReference(ourRef, baseRef);
    if (!weChanged) merged.push(theirRef);
    else if (!theyChanged) merged.push(ourRef);
    // 両方で変えていたら、更新日時の新しいほうにする
    else merged.push(timeOf(theirRef) > timeOf(ourRef) ? theirRef : ourRef);
  });

  (ours || []).forEach(ourRef => {
    if (theirsById.has(ourRef.id)) return;
    const baseRef = baseById.get(ourRef.id);
    // 別のタブで削除されたもの。このタブで追加・編集したものだけ残す
    if (baseRef && isSameReference(ourRef, baseRef)) return;
    merged.push(ourRef);
  });

  return merged;
};

// 保存されている文字列を、保存するときと同じ形に整えた一覧にする。読めなければ null
const parseStoredList = (text) => {
  if (text === null || text === undefined || text === '') return [];
  try {
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? validateAndCleanData(parsed).cleaned : null;
  } catch (error) {
    return null;
  }
};

/**
 * 保存されている文字列どうしと、このタブの一覧を合わせる。
 * 比べるときは保存するときと同じ形に整える（入力したばかりの出版年が文字列のままでも、変えたとみなさないように）
 * @param {Array} current - このタブのいまの一覧
 * @param {string|null} baseText - このタブが最後に保存した（読み込んだ）文字列
 * @param {string|null} storedText - いま保存されている文字列
 * @returns {Array|null} 合わせた一覧。保存されている内容が読めないときは null
 */
export const mergeWithStoredText = (current, baseText, storedText) => {
  const theirs = parseStoredList(storedText);
  if (theirs === null) return null;
  const base = parseStoredList(baseText) || [];
  const cleanedOurs = validateAndCleanData(current).cleaned;
  const merged = mergeReferenceLists(base, cleanedOurs, theirs);
  // このタブの文献は、整える前の元のオブジェクトに戻す（中身は同じなので、一覧の行を描き直さずに済む）
  const originalById = new Map(current.map(ref => [ref.id, ref]));
  const cleanedIds = new Set(cleanedOurs);
  return merged.map(ref => (cleanedIds.has(ref) ? originalById.get(ref.id) : ref));
};
