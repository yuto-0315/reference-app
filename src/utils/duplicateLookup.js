// 内容が同じ文献を探す（dataUtils の findDuplicate と同じ判定）。
// findDuplicate は呼ぶたびに登録済みの全件を参考文献の形に整形し直すため、2000件ほどあると1回に数十ミリ秒かかり、
// AIで読み取った文献を何件も確かめるときは件数分だけ遅くなる。
// 登録済みの文献は書き換えるたびに新しいオブジェクトになる（同じオブジェクトの中身は変わらない）ので、
// オブジェクトごとに整形した文字列を覚えておき、2回目からは整形し直さない
import { formatReference, migrateReferenceData } from './formatters';
import { stripComputedFields } from './dataUtils';

const comparableTextCache = new WeakMap();

const toComparableText = (ref) => formatReference(migrateReferenceData(stripComputedFields(ref)));

const cachedComparableText = (ref) => {
  if (!ref || typeof ref !== 'object') return toComparableText(ref);
  if (!comparableTextCache.has(ref)) comparableTextCache.set(ref, toComparableText(ref));
  return comparableTextCache.get(ref);
};

/**
 * @param {Array} references - 登録済みの文献
 * @param {Object} newReference - 調べる文献（入力中のものは毎回変わるので覚えない）
 * @returns {Object|null} 同じ内容（または同じID）の登録済みの文献
 */
export const findDuplicateCached = (references, newReference) => {
  if (!Array.isArray(references) || !newReference) return null;
  const newReferenceText = toComparableText(newReference);
  return references.find(ref =>
    (newReference.id && ref.id === newReference.id) ||
    cachedComparableText(ref) === newReferenceText
  ) || null;
};

/**
 * 手の空いているときに、登録済みの文献の整形を済ませておく（入力画面を開いたときに呼ぶ）。
 * 「追加」を押したときに全件の整形を待たずに済むようにする
 * @returns {Function} 取りやめる関数
 */
export const warmDuplicateLookup = (references) => {
  const run = () => (Array.isArray(references) ? references : []).forEach(cachedComparableText);
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const timer = setTimeout(run, 200);
  return () => clearTimeout(timer);
};
