// データ整合性とクリーンアップユーティリティ
import { formatReference, migrateReferenceData, REFERENCE_TYPES } from './formatters';

const PERSON_LIST_KEYS = ['authors', 'originalAuthors', 'originalAuthorsEnglish'];
const PERSON_FIELDS = ['lastName', 'firstName', 'reading'];
// 訳者は、翻訳書では人の一覧、日本語書籍などでは文字列で持つ。一覧のときだけ人の一覧としてそろえる
const isPersonList = (key, value) => PERSON_LIST_KEYS.includes(key) || (key === 'translators' && Array.isArray(value));
// NaN・Infinity は保存すると null に変わり、読み直したときに内容が変わってしまう（出力にも「NaN」と出る）ため、有限の数だけを数として扱う
const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value);

// 手で編集したJSONなどで、著者が文字列だったり項目がオブジェクトだったりしても画面が落ちないよう、
// 画面が想定する形（著者は姓・名・読みの文字列を持つオブジェクトの配列、その他は文字か数）にそろえる
const toPerson = (person) => {
  if (typeof person === 'string') return { lastName: person, firstName: '', reading: '' };
  if (!person || typeof person !== 'object') return null;
  return Object.fromEntries(PERSON_FIELDS.map(field => [
    field,
    typeof person[field] === 'string' || isFiniteNumber(person[field]) ? String(person[field]) : ''
  ]));
};

export const sanitizeReference = (reference) => {
  if (!reference || typeof reference !== 'object' || Array.isArray(reference)) return null;
  const sanitized = {};
  Object.entries(reference).forEach(([key, value]) => {
    if (isPersonList(key, value)) {
      sanitized[key] = (Array.isArray(value) ? value : [value]).map(toPerson).filter(Boolean);
    } else if (typeof value === 'string' || isFiniteNumber(value) || typeof value === 'boolean') {
      sanitized[key] = value;
    }
    // オブジェクト・配列など、どの入力欄にも当てはまらない値は持ち込まない
  });
  if (sanitized.id !== undefined) sanitized.id = String(sanitized.id);
  return sanitized;
};

// ["japanese-book"] のような配列も、キーとして文字列に直されると種類に一致してしまうため、文字列だけを受け付ける
export const isKnownReferenceType = (type) => typeof type === 'string' && Object.prototype.hasOwnProperty.call(REFERENCE_TYPES, type);

/**
 * 表示時に毎回計算し直す項目（a,b,cのサフィックス）を取り除く
 * 編集画面経由で保存されると、文献の増減後も古いサフィックスが残ってしまうため
 * @param {Object} reference - 参考文献
 * @returns {Object} 計算項目を除いた参考文献
 */
export const stripComputedFields = (reference) => {
  const { yearSuffix, displayYear, ...rest } = reference;
  return rest;
};

/**
 * 配列から重複を除去する（IDベース）
 * @param {Array} references - 参考文献の配列
 * @returns {Array} 重複を除去した配列
 */
export const removeDuplicates = (references) => {
  if (!Array.isArray(references)) {
    return [];
  }

  const seen = new Set();
  const uniqueReferences = [];

  references.forEach((ref) => {
    if (!ref || typeof ref !== 'object' || !ref.id || seen.has(ref.id)) return;
    seen.add(ref.id);
    uniqueReferences.push(ref);
  });

  return uniqueReferences;
};

/**
 * データの整合性をチェックして修復する
 * @param {Array} references - 参考文献の配列
 * @returns {Object} { cleaned: Array, stats: Object }
 */
export const validateAndCleanData = (references) => {
  const stats = {
    originalCount: 0,
    duplicatesRemoved: 0,
    invalidDataRemoved: 0,
    finalCount: 0
  };

  if (!Array.isArray(references)) {
    return { cleaned: [], stats };
  }

  stats.originalCount = references.length;

  // 1. 基本的な不正データを除去（形をそろえたうえで、IDと文献の種類があるものだけ残す）
  const validReferences = references.map(sanitizeReference).filter((ref) => {
    if (!ref || !ref.id || !isKnownReferenceType(ref.type)) {
      stats.invalidDataRemoved++;
      return false;
    }
    return true;
  });

  // 2. 重複を除去
  const beforeDuplicateRemoval = validReferences.length;
  const uniqueReferences = removeDuplicates(validReferences);
  stats.duplicatesRemoved = beforeDuplicateRemoval - uniqueReferences.length;

  // 3. 必須フィールドの検証と修復
  const cleanedReferences = uniqueReferences.map((ref) => {
    const cleaned = stripComputedFields(ref);

    // createdAtがない場合は追加
    if (!cleaned.createdAt) {
      cleaned.createdAt = new Date().toISOString();
    }

    // updatedAtがない場合は追加
    if (!cleaned.updatedAt) {
      cleaned.updatedAt = cleaned.createdAt;
    }

    // 年が文字列の場合は数値に変換
    if (cleaned.year && typeof cleaned.year === 'string') {
      const yearNum = parseInt(cleaned.year, 10);
      if (!isNaN(yearNum)) {
        cleaned.year = yearNum;
      }
    }

    return cleaned;
  });

  stats.finalCount = cleanedReferences.length;

  return { cleaned: cleanedReferences, stats };
};

/**
 * 参考文献が既に存在するかチェック
 * @param {Array} references - 既存の参考文献配列
 * @param {Object} newReference - 新しい参考文献
 * @returns {boolean} 既に存在する場合はtrue
 */
// 同じ文献かどうかを比べるための文字列（参考文献一覧に出る1行）
const toComparableText = (ref) => formatReference(migrateReferenceData(stripComputedFields(ref)));

export const findDuplicate = (references, newReference) => {
  if (!Array.isArray(references) || !newReference) {
    return null;
  }

  // 内容ベースのチェック：参考文献一覧に出力される文字列が同じなら同じ文献とみなす
  // （別のIDで登録された同じ文献も見つけられるように）
  const newReferenceText = toComparableText(newReference);

  return references.find(ref =>
    (newReference.id && ref.id === newReference.id) ||
    toComparableText(ref) === newReferenceText
  ) || null;
};

export const isDuplicate = (references, newReference) => Boolean(findDuplicate(references, newReference));

// 読めなかった保存データを残しておく場所。空のデータで上書きして、文献がすべて消えてしまうのを防ぐ
export const CORRUPT_BACKUP_SUFFIX = ':unreadable-backup';

/**
 * ローカルストレージからデータを安全に読み込む
 * 読めなかったときは元の文字列を別の場所に退避し、problem で知らせる（黙って空にしない）
 * @param {string} storageKey - ストレージキー
 * @returns {{ references: Array, problem: null | 'unreadable', invalidCount: number }}
 */
export const readStoredReferences = (storageKey) => {
  let savedData = null;
  try {
    savedData = localStorage.getItem(storageKey);
  } catch (error) {
    // 保存データの読み取り自体が禁止されている（プライベートモードの制限など）
    return { references: [], problem: 'unavailable', invalidCount: 0 };
  }
  if (!savedData) return { references: [], problem: null, invalidCount: 0 };

  let parsedData;
  try {
    parsedData = JSON.parse(savedData);
  } catch (error) {
    parsedData = null;
  }
  const keepOriginal = () => {
    try {
      localStorage.setItem(`${storageKey}${CORRUPT_BACKUP_SUFFIX}`, savedData);
    } catch (error) {
      // 退避できなくても、読めなかったことは知らせる
    }
  };
  if (!Array.isArray(parsedData)) {
    keepOriginal();
    return { references: [], problem: 'unreadable', invalidCount: 0 };
  }

  const { cleaned, stats } = validateAndCleanData(parsedData);
  // 読めない文献は一覧から外れるため、元の内容を残しておく
  if (stats.invalidDataRemoved > 0) keepOriginal();
  return { references: cleaned, problem: null, invalidCount: stats.invalidDataRemoved };
};

export const loadFromStorage = (storageKey) => readStoredReferences(storageKey).references;

/**
 * ローカルストレージに安全に保存する
 * @param {string} storageKey - ストレージキー
 * @param {Array} references - 参考文献配列
 * @returns {boolean} 保存できたか（容量不足などで失敗したら false）
 */
export const saveToStorage = (storageKey, references) => {
  try {
    const { cleaned } = validateAndCleanData(references);
    localStorage.setItem(storageKey, JSON.stringify(cleaned));
    return true;
  } catch (error) {
    return false;
  }
};

// 参考文献一覧に出る文字列が同じ文献（同じ文献を2回登録したもの）を、先に登録したものだけ残して取り除く
export const removeContentDuplicates = (references) => {
  const seenTexts = new Set();
  return references.filter(ref => {
    const text = formatReference(migrateReferenceData(stripComputedFields(ref)));
    if (seenTexts.has(text)) return false;
    seenTexts.add(text);
    return true;
  });
};

const timeOf = (reference) => Date.parse(reference.updatedAt || reference.createdAt || '') || 0;

const hasNamedPerson = (people) => Array.isArray(people) && people.some(person => person.lastName || person.firstName);

// v2.10.0 では保存のたびに翻訳書の訳者が消えていた（更新日時は変わらない）。
// 以前に保存したファイルを読み込めば、訳者だけ取り戻せるようにする
const restoresLostTranslators = (existing, imported) =>
  existing.type === 'translation' &&
  timeOf(imported) === timeOf(existing) &&
  !hasNamedPerson(existing.translators) &&
  hasNamedPerson(imported.translators);

/**
 * JSONから取り込む内容を決める。
 * - 同じIDの文献は、取り込むほうが新しく更新されていれば置き換える（別のPCで直した内容を持ち帰れるように）
 * - 新しいIDの文献は、同じ内容の文献がなければ追加する
 * @returns {{ next: Array, added: number, updated: number, unchanged: number, duplicates: number, invalid: number }}
 */
export const planImport = (existingReferences, importedData, createId) => {
  const result = { next: [...existingReferences], added: 0, updated: 0, unchanged: 0, duplicates: 0, invalid: 0 };
  // 文献の配列でないファイルを渡されても落ちないようにする（登録済みの文献はそのまま）
  if (!Array.isArray(importedData)) return result;
  // 同じファイルの中で同じIDが使われていても、別の文献として扱う（後ろのものが消えないように）
  const idsInFile = new Set();
  const withUniqueIds = importedData.map(ref => {
    if (!ref || typeof ref !== 'object') return ref;
    const id = ref.id ? String(ref.id) : '';
    let uniqueId = id && !idsInFile.has(id) ? id : createId();
    // 新しく作ったIDが、ファイルの前のほうに書かれていたIDと重なると、重複として黙って消えてしまうため作り直す。
    // 作り直しても重なり続けるとき（IDの作り方が同じ値を返すなど）に止まらなくならないよう、番号を付けて必ず別のIDにする
    for (let attempt = 1; idsInFile.has(uniqueId); attempt += 1) uniqueId = `${createId()}-${attempt}`;
    idsInFile.add(uniqueId);
    return { ...ref, id: uniqueId };
  });
  // 整える処理は、日時のない文献に今の日時を入れる。ファイルに日時がなかった文献は、
  // 「いちばん古い」とみなさないと、手元で直した新しい内容をファイルの古い内容で置き換えてしまう
  const idsWithTime = new Set(withUniqueIds
    .filter(ref => ref && typeof ref === 'object' && (ref.updatedAt || ref.createdAt))
    .map(ref => ref.id));
  const importedTimeOf = (ref) => (idsWithTime.has(ref.id) ? timeOf(ref) : 0);
  const { cleaned, stats } = validateAndCleanData(withUniqueIds);
  result.invalid = stats.invalidDataRemoved;

  // 文献ごとに一覧の文字列を作り直すと、件数が多いと読み込みが止まったように遅くなるため、
  // 一覧に出る文字列を数えておき、置き換え・追加のたびに数え直す
  const textCounts = new Map();
  const countText = (text, delta) => {
    const count = (textCounts.get(text) || 0) + delta;
    if (count > 0) textCounts.set(text, count);
    else textCounts.delete(text);
  };
  const indexById = new Map();
  result.next.forEach((ref, index) => {
    countText(toComparableText(ref), 1);
    indexById.set(ref.id, index);
  });

  cleaned.forEach(ref => {
    const existingIndex = indexById.get(ref.id);
    if (existingIndex !== undefined) {
      const existing = result.next[existingIndex];
      if (importedTimeOf(ref) > timeOf(existing) || restoresLostTranslators(existing, ref)) {
        countText(toComparableText(existing), -1);
        countText(toComparableText(ref), 1);
        result.next[existingIndex] = ref;
        result.updated += 1;
      } else {
        result.unchanged += 1;
      }
      return;
    }
    const text = toComparableText(ref);
    if (textCounts.has(text)) {
      result.duplicates += 1;
      return;
    }
    countText(text, 1);
    indexById.set(ref.id, result.next.length);
    result.next.push({ ...ref, importedAt: new Date().toISOString() });
    result.added += 1;
  });
  return result;
};

/**
 * まとめて変更した内容だけを元に戻す関数を作る。
 * 変更前の一覧を丸ごと戻すと、そのあと別のタブや別の操作で加えた変更まで消えてしまうため、
 * 変更した文献だけを変更前の状態に戻し、追加した文献だけを取り除く
 */
export const createUndo = (previousReferences, nextReferences) => {
  const previousById = new Map(previousReferences.map((ref, index) => [ref.id, { ref, index }]));
  const nextById = new Map(nextReferences.map(ref => [ref.id, ref]));
  const addedIds = new Set(nextReferences.filter(ref => !previousById.has(ref.id)).map(ref => ref.id));
  const changed = previousReferences.filter(ref => nextById.get(ref.id) !== ref);

  return (currentReferences) => {
    const changedById = new Map(changed.map(ref => [ref.id, ref]));
    const restored = currentReferences
      .filter(ref => !addedIds.has(ref.id))
      .map(ref => changedById.get(ref.id) || ref);
    // 削除した文献は、元の位置に戻す
    changed
      .filter(ref => !restored.some(current => current.id === ref.id))
      .sort((a, b) => previousById.get(a.id).index - previousById.get(b.id).index)
      .forEach(ref => restored.splice(Math.min(previousById.get(ref.id).index, restored.length), 0, ref));
    return restored;
  };
};
