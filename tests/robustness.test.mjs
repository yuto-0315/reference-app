// 壊れたデータや悪意のあるデータ（手で編集したJSON・別のアプリのファイル・AIの崩れた返答・外部APIの想定外の応答）が入っても、
// 画面が落ちたり、保存した文献が消えたり、「undefined」などの文字が参考文献一覧に出たりしないことを、乱数で作ったデータで確かめる。
// 乱数は種（seed）から決まるので、失敗したときに表示される seed を ROBUSTNESS_SEED に入れれば同じデータで再現できる：
//   ROBUSTNESS_SEED=12345 ROBUSTNESS_CASES=1 npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REFERENCE_TYPES, getReferenceTypeFields, formatReference, formatCitation, migrateReferenceData, addYearSuffixes,
  buildSortReadingLookup, getSortReading, isSortReadingMissing, getYearSuffixGroupKey, formatAuthors
} from '../src/utils/formatters.js';
import {
  sanitizeReference, validateAndCleanData, readStoredReferences, saveToStorage, planImport, createUndo,
  removeContentDuplicates, findDuplicate, CORRUPT_BACKUP_SUFFIX
} from '../src/utils/dataUtils.js';
import { readAiReply } from '../src/utils/aiImport.js';
import { convertReferenceType } from '../src/utils/typeChange.js';
import { findReferenceProblems } from '../src/utils/validation.js';
import { collectReadingGroups, applyReadings, getBulkEditableFields, applyFieldValue } from '../src/utils/bulkEdit.js';
import { lookupReadingCandidates, canLookupReading } from '../src/utils/nameReading.js';
import { readLastBackup, saveLastBackup, fingerprintReferences, describeElapsedDays } from '../src/utils/backupStatus.js';
import { toSafeHref, toDoiHref } from '../src/utils/safeUrl.js';

const BASE_SEED = Number.parseInt(process.env.ROBUSTNESS_SEED, 10) || 20251214;
const CASES = Number.parseInt(process.env.ROBUSTNESS_CASES, 10) || 1000;

// ---- 再現できる乱数 ----
const mulberry32 = (seed) => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const makeRandom = (seed) => {
  const next = mulberry32(seed);
  const int = (n) => Math.floor(next() * n);
  return {
    int,
    chance: (p) => next() < p,
    pick: (list) => list[int(list.length)]
  };
};

// ---- 失敗したときに入力を読める形で出す（undefined・NaN・自前の __proto__ も見えるように） ----
const describeInput = (value, depth = 0) => {
  if (depth > 6) return '…';
  if (value === undefined) return 'undefined';
  if (typeof value === 'number') return Object.is(value, -0) ? '-0' : String(value);
  if (typeof value === 'string') return value.length > 80 ? `${JSON.stringify(value.slice(0, 40))}…(${value.length}文字)` : JSON.stringify(value);
  if (value === null || typeof value !== 'object') return String(value);
  if (Array.isArray(value)) return `[${value.map(item => describeInput(item, depth + 1)).join(', ')}]`;
  return `{${Object.keys(value).map(key => `${JSON.stringify(key)}: ${describeInput(value[key], depth + 1)}`).join(', ')}}`;
};

// 各ケースを別々の種で作り、失敗したらその種と入力を添えて知らせる
const forEachCase = (name, build, check, cases = CASES) => {
  for (let index = 0; index < cases; index += 1) {
    const seed = BASE_SEED + index;
    const input = build(makeRandom(seed));
    try {
      check(input, makeRandom(seed ^ 0x5bd1e995));
    } catch (error) {
      error.message = `${name}\n再現: ROBUSTNESS_SEED=${seed} ROBUSTNESS_CASES=1 npm test\n入力: ${describeInput(input)}\n${error.message}`;
      throw error;
    }
  }
};

// ---- 乱数で作る値 ----
const TYPES = Object.keys(REFERENCE_TYPES);
const ODD_TYPES = ['unknown', '', ' japanese-book', 'JAPANESE-BOOK', '__proto__', 'constructor', 'toString', 'hasOwnProperty', null, 5, true, ['japanese-book'], { type: 'japanese-book' }];
const PERSON_LIST_KEYS = ['authors', 'originalAuthors', 'originalAuthorsEnglish', 'translators'];
const LEGACY_KEYS = ['authorLastName', 'authorFirstName', 'authorReading', 'originalAuthorLastName', 'originalAuthorFirstName', 'translatorNames'];
const DANGEROUS_KEYS = ['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty', '__defineGetter__'];
const ALL_FIELD_KEYS = [...new Set(TYPES.flatMap(type => getReferenceTypeFields(type).map(field => field.key)))];
const FORBIDDEN_OUTPUTS = ['undefined', 'null', 'NaN', '[object Object]', 'Invalid Date'];

const LONG_STRING = 'あ'.repeat(5000);
const STRINGS = [
  '', ' ', '　', '\n\t ', 'undefined', 'null', 'NaN', '[object Object]', 'Invalid Date',
  '__proto__', '__proto_', '_', 'proto__', '__defineGetter_', 'constructor', 'prototype', 'toString', 'hasOwnProperty',
  '山田', '太郎', 'やまだ たろう', '文部科学省', 'Grout', 'Donald J.', '2020', '２０２０', ' 1999 ', '0', '-1', '1e400',
  '15~28', 'pp.3頁', '第3巻', '１２-３４', '編', '頁', 'ほか', '・', 'https://example.com/a', 'javascript:alert(1)',
  '10.1234/abc', '10.1234/\ud800', '2020-02-11', '2020-13-45', 'not a date', '𝄞🎵', 'עברית العربية', '\u200b\u200d\ufeff',
  '\u202e反転', '\ud800', 'a\udc00b', '<img src=x onerror=alert(1)>', '```', LONG_STRING
];
const NUMBERS = [0, -0, 1, -1, 7, 2020, 1999.5, -2020, NaN, Infinity, -Infinity, 1e21, Number.MAX_SAFE_INTEGER + 2, Number.MIN_VALUE, 1e308];

const randomString = (r) => {
  if (r.chance(0.8)) return r.pick(STRINGS);
  // 任意の文字（サロゲートの片割れや制御文字も含む）
  return Array.from({ length: r.int(12) }, () => String.fromCharCode(r.int(0x10000))).join('');
};

const randomScalar = (r) => r.pick([
  () => null, () => undefined, () => true, () => false, () => r.pick(NUMBERS), () => randomString(r), () => randomString(r)
])();

const randomValue = (r, depth = 0) => {
  const roll = r.int(10);
  if (depth > 2 || roll < 6) return randomScalar(r);
  if (roll < 8) return Array.from({ length: r.int(4) }, () => randomValue(r, depth + 1));
  const object = {};
  Array.from({ length: r.int(4) }, () => r.pick([...ALL_FIELD_KEYS, 'lastName', 'firstName', 'reading', 'type', 'id']))
    .forEach(key => { object[key] = randomValue(r, depth + 1); });
  return object;
};

// JSON.parse は "__proto__" を自前の項目として作る（代入とは違い、プロトタイプは変わらない）。同じ形を作る
const defineOwn = (object, key, value) => Object.defineProperty(object, key, { value, enumerable: true, writable: true, configurable: true });

const validPerson = (r) => ({ lastName: r.pick(['山田', '鈴木', 'Grout', 'グラウト']), firstName: r.pick(['太郎', '花子', 'Donald J.', '']), reading: r.pick(['', 'やまだ たろう']) });

const randomPerson = (r) => r.pick([
  () => validPerson(r),
  () => validPerson(r),
  () => ({ lastName: randomValue(r) }),
  () => ({ lastName: randomValue(r), firstName: randomValue(r), reading: randomValue(r) }),
  () => ({ lastName: { lastName: '山田' }, firstName: ['太郎'] }),
  () => randomString(r),
  () => r.pick(NUMBERS),
  () => null,
  () => undefined,
  () => [validPerson(r)]
])();

const randomPeople = (r) => r.pick([
  () => Array.from({ length: r.int(6) }, () => randomPerson(r)),
  () => Array.from({ length: r.int(3) }, () => validPerson(r)),
  () => randomString(r),
  () => validPerson(r),
  () => null,
  () => r.pick(NUMBERS),
  () => randomValue(r)
])();

const validFieldValue = (r, field) => {
  if (field.type === 'authors' || field.type === 'translation-authors') return Array.from({ length: 1 + r.int(5) }, () => validPerson(r));
  if (field.type === 'number') return r.pick([1990, 2000, 2020, '2020']);
  if (field.type === 'date') return '2020-02-11';
  if (field.type === 'url') return 'https://example.com/x';
  return r.pick(['山田', 'T', '音楽之友社', '15-28', '3', '第2巻']);
};

let idCounter = 0;
const randomId = (r) => (r.chance(0.8)
  ? `id-${r.int(40)}`
  : r.pick([0, 7, NaN, '', ' ', null, true, {}, [], '__proto__', 'constructor', 'hasOwnProperty', `id-${++idCounter}`]));

const randomDate = (r) => r.pick([
  '2024-01-01T00:00:00Z', '2025-06-28T06:54:19.388Z', '2023-12-31', 'garbage', '', 0, 1e20, -1, true, null, undefined, { a: 1 }
]);

const randomReference = (r) => {
  const reference = {};
  const typeRoll = r.int(20);
  if (typeRoll < 15) reference.type = r.pick(TYPES);
  else if (typeRoll < 18) reference.type = r.pick(ODD_TYPES);
  const fieldType = TYPES.includes(reference.type) ? reference.type : r.pick(TYPES);
  getReferenceTypeFields(fieldType).forEach(field => {
    const roll = r.int(20);
    if (roll < 9) reference[field.key] = validFieldValue(r, field);
    else if (roll < 15) reference[field.key] = randomValue(r);
    else if (roll < 17) reference[field.key] = randomPeople(r);
  });
  if (r.chance(0.3)) reference[r.pick(ALL_FIELD_KEYS)] = randomValue(r);
  PERSON_LIST_KEYS.forEach(key => { if (r.chance(0.2)) reference[key] = randomPeople(r); });
  LEGACY_KEYS.forEach(key => { if (r.chance(0.15)) reference[key] = r.chance(0.7) ? randomString(r) : randomValue(r); });
  if (r.chance(0.9)) reference.id = randomId(r);
  if (r.chance(0.7)) reference.createdAt = randomDate(r);
  if (r.chance(0.6)) reference.updatedAt = randomDate(r);
  if (r.chance(0.1)) reference.yearSuffix = randomValue(r);
  if (r.chance(0.1)) reference.displayYear = randomValue(r);
  DANGEROUS_KEYS.forEach(key => { if (r.chance(0.08)) defineOwn(reference, key, randomValue(r)); });
  return reference;
};

const randomTopLevel = (r) => r.pick([
  () => Array.from({ length: r.int(12) }, () => (r.chance(0.85) ? randomReference(r) : randomValue(r))),
  () => Array.from({ length: r.int(12) }, () => randomReference(r)),
  () => randomValue(r),
  () => randomReference(r),
  () => ({ references: [randomReference(r)] })
])();

const randomReferenceList = (r) => Array.from({ length: r.int(12) }, () => randomReference(r));

// ---- 確かめる内容 ----
const roundTrip = (value) => JSON.parse(JSON.stringify(value));
// JSON.parse("-0") は -0 を作り、保存し直すと 0 になる。表示も同じ「0」なので、比べるときは同じものとみなす
const withoutNegativeZero = (value) => {
  if (Object.is(value, -0)) return 0;
  if (Array.isArray(value)) return value.map(withoutNegativeZero);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withoutNegativeZero(item)]));
  return value;
};
const assertSurvivesSave = (value, message) => assert.deepEqual(roundTrip(value), withoutNegativeZero(value), message);

// 出力に「undefined」などが出ていないか。入力そのものにその文字があるときは、入力どおりなので除く
const assertCleanOutput = (output, reference, label) => {
  assert.equal(typeof output, 'string', `${label} が文字列ではない`);
  const source = JSON.stringify(reference);
  FORBIDDEN_OUTPUTS.forEach(word => {
    if (!source.includes(word)) assert.ok(!output.includes(word), `${label} に「${word}」が出ている: ${output.slice(0, 200)}`);
  });
};

const allowedKeysFor = (type) => new Set(['type', ...getReferenceTypeFields(type).map(field => field.key)]);

// 一覧の画面・出力欄・編集画面で、保存済みの文献に対して呼ばれる処理を一通り通す
const exerciseListFunctions = (references, r, { checkOutput }) => {
  const migrated = references.map(migrateReferenceData);
  const withSuffixes = addYearSuffixes(references);
  assert.equal(withSuffixes.length, references.length);
  const lookup = buildSortReadingLookup(references);
  migrated.forEach((ref, index) => {
    const withSuffix = { ...ref, yearSuffix: withSuffixes[index]?.yearSuffix || '' };
    const page = r.pick(['', '5', '５', '12-15', 'pp.3頁', 5, ref.pages || '']);
    const outputs = {
      formatReference: formatReference(withSuffix),
      formatCitation: formatCitation(withSuffix, page),
      formatCitationRaw: formatCitation(ref, '5'),
      formatAuthors: formatAuthors(ref.authors, r.chance(0.5), r.chance(0.5)),
      getSortReading: getSortReading(ref, lookup),
      getYearSuffixGroupKey: getYearSuffixGroupKey(references[index])
    };
    Object.entries(outputs).forEach(([label, output]) => {
      if (checkOutput && label !== 'getYearSuffixGroupKey') assertCleanOutput(output, references[index], label);
      else assert.equal(typeof output, 'string', label);
    });
    outputs.getSortReading.localeCompare(getSortReading(migrated[0], lookup), 'ja');
    assert.equal(typeof isSortReadingMissing(ref, lookup), 'boolean');
    assert.equal(typeof findReferenceProblems(ref), 'object');
    const newType = r.pick([...TYPES, 'unknown']);
    const converted = convertReferenceType(ref, newType);
    const allowed = allowedKeysFor(newType);
    Object.keys(converted).forEach(key => assert.ok(allowed.has(key), `種類を変えた結果に、新しい種類にない項目 ${key} がある`));
    assert.equal(typeof findReferenceProblems(converted), 'object');
    toSafeHref(ref.url);
    toDoiHref(ref.doi);
    canLookupReading({ kind: 'organization', name: ref.organization });
    (Array.isArray(ref.authors) ? ref.authors : []).forEach(person => canLookupReading({ kind: 'person', ...person }));
  });
  const groups = collectReadingGroups(references);
  const readingByKey = Object.fromEntries(groups.map(group => [group.key, r.pick(['よみ', group.readings[0] || 'よみ'])]));
  const updated = applyReadings(references, readingByKey, '2026-01-01T00:00:00Z');
  assert.equal(updated.length, references.length);
  const fields = getBulkEditableFields(references);
  fields.forEach(field => {
    assert.equal(applyFieldValue(references, field.referenceIds, field, field.inputType === 'number' ? '2020' : '値', 'now').length, references.length);
  });
  if (references.length > 0) findDuplicate(references, r.pick(references));
  findDuplicate(references, randomReference(r));
  removeContentDuplicates(references);
  fingerprintReferences(references);
};

// 乱数ではめったに当たらない組み合わせを、決まった入力として必ず確かめる
const TRICKY_REFERENCES = [
  // 団体名が「__proto_」だと、a,b,c を付けるときのまとめの名前が「__proto__」になる
  { id: 't1', type: 'website', organization: '__proto_', title: 'T', url: 'https://example.com', accessDate: '2020-02-11' },
  { id: 't2', type: 'organization-book', organization: '__proto', title: 'T', year: '_' },
  // JSON.parse で作られる自前の「__proto__」
  JSON.parse('{"id":"t3","type":"japanese-book","__proto__":{"polluted":true},"title":"T","constructor":{"x":1}}'),
  JSON.parse('{"id":"t4","type":"japanese-book","__proto__":"編","prototype":[1],"authors":[{"__proto__":{"lastName":"x"}}]}'),
  // 種類名がオブジェクト本来の項目名
  { id: 't5', type: 'constructor', title: 'T' },
  { id: 't6', type: ['japanese-book'], title: 'T' },
  // 数で入った団体名・読み仮名、壊れた文字の入ったDOI
  { id: 't7', type: 'organization-book', organization: 123, organizationReading: 456, title: 'T', year: 2020 },
  { id: 't8', type: 'japanese-book', authors: [{ lastName: '山田', firstName: '太郎', reading: 5 }], doi: '10.1234/\ud800', title: 'T', year: 2020 },
  // 原書出版年のない翻訳書、日付として読めない閲覧日、NaN・Infinity
  { id: 't9', type: 'translation', originalAuthors: [{ lastName: 'グラウト', firstName: '' }], translators: '戸口幸策', title: 'T', year: 1998 },
  { id: 't10', type: 'website', organization: '文化庁', title: 'T', url: 'https://example.com', accessDate: '2020年2月頃' },
  { id: 't11', type: 'japanese-book', authors: [{ lastName: NaN, firstName: Infinity }], title: NaN, year: Infinity, pages: -0 },
  // 人の欄に null・数・文字列・配列が混じったもの
  { id: 't12', type: 'translation', originalAuthors: [null, 5, 'グラウト', ['x']], originalAuthorsEnglish: 'Grout', translators: [null], title: 'T' }
];

test('決まった意地悪な入力でも、形をそろえる処理と一覧の処理が落ちず、プロトタイプも書き換わらない', () => {
  const r = makeRandom(BASE_SEED);
  const { cleaned } = validateAndCleanData(TRICKY_REFERENCES);
  assert.equal({}.polluted, undefined);
  cleaned.forEach(ref => assert.equal(Object.getPrototypeOf(ref), Object.prototype));
  assert.deepEqual(cleaned.map(ref => ref.id), ['t1', 't2', 't3', 't4', 't7', 't8', 't9', 't10', 't11', 't12']);
  exerciseListFunctions(cleaned, r, { checkOutput: true });
  exerciseListFunctions(TRICKY_REFERENCES, r, { checkOutput: false });
  assert.equal(toDoiHref('10.1234/\ud800'), null);
  assert.equal(formatCitation(cleaned.find(ref => ref.id === 't9')), '(グラウト　1998)');
  assert.match(formatReference(cleaned.find(ref => ref.id === 't10')), /\(2020年2月頃閲覧\)/);
  assert.equal(readAiReply('[{"type":["japanese-book"],"title":"T"}]').candidates.length, 0);
  assert.deepEqual(readAiReply('[{"type":"japanese-book","editors":[{"lastName":{"a":1},"firstName":"花子"}]}]').candidates[0].reference.editors, '花子');
});

test('どんな形のデータでも、形をそろえる処理は落ちず、2回通しても保存し直しても結果が変わらない', () => {
  forEachCase('sanitizeReference / validateAndCleanData', randomTopLevel, (input) => {
    const items = Array.isArray(input) ? input : [input];
    items.forEach(item => {
      const once = sanitizeReference(item);
      if (once === null) return;
      assert.equal(Object.getPrototypeOf(once), Object.prototype, 'プロトタイプが書き換わっている');
      assert.deepEqual(sanitizeReference(once), once, '2回通すと結果が変わる');
      assertSurvivesSave(once, '保存して読み直すと結果が変わる');
    });

    const { cleaned, stats } = validateAndCleanData(input);
    if (!Array.isArray(input)) assert.deepEqual(cleaned, []);
    assert.equal(stats.finalCount, cleaned.length);
    assert.equal(stats.originalCount, stats.invalidDataRemoved + stats.duplicatesRemoved + stats.finalCount);
    assertSurvivesSave(cleaned, '保存して読み直すと結果が変わる');
    const again = validateAndCleanData(roundTrip(cleaned));
    assert.deepEqual(again.cleaned, roundTrip(cleaned), 'もう一度通すと結果が変わる');
    assert.equal(again.stats.invalidDataRemoved + again.stats.duplicatesRemoved, 0);
    cleaned.forEach(ref => {
      assert.ok(Object.prototype.hasOwnProperty.call(REFERENCE_TYPES, ref.type));
      assert.ok(typeof ref.id === 'string' && ref.id !== '');
      assert.equal(Object.getPrototypeOf(ref), Object.prototype);
    });
    assert.equal(new Set(cleaned.map(ref => ref.id)).size, cleaned.length, 'IDが重複している');
  });
});

test('形をそろえた文献なら、一覧・引用・並べ替え・編集の処理が落ちず、「undefined」などを出さない', () => {
  forEachCase('保存済みの文献に対する処理', randomReferenceList, (input, r) => {
    exerciseListFunctions(validateAndCleanData(input).cleaned, r, { checkOutput: true });
  });
});

test('形をそろえる前の崩れた文献を渡しても、一覧・引用・並べ替え・編集の処理は落ちない', () => {
  forEachCase('崩れたままの文献に対する処理', randomReferenceList, (input, r) => {
    exerciseListFunctions(input, r, { checkOutput: false });
  });
});

const timeOf = (reference) => Date.parse(reference.updatedAt || reference.createdAt || '') || 0;
const hasNamedPerson = (people) => Array.isArray(people) && people.some(person => person.lastName || person.firstName);

test('ファイルの取り込みでは、登録済みの文献を消したり書き換えたりせず、件数の内訳が合う', () => {
  const build = (r) => {
    const existing = validateAndCleanData(randomReferenceList(r)).cleaned;
    if (r.chance(0.1)) return { existing, imported: randomValue(r) };
    const imported = Array.from({ length: r.int(10) }, () => {
      const base = existing.length > 0 && r.chance(0.5) ? r.pick(existing) : null;
      if (!base) return r.chance(0.85) ? randomReference(r) : randomValue(r);
      return r.pick([
        () => ({ ...base, title: '直した', updatedAt: '2099-01-01T00:00:00Z' }),
        () => ({ ...base, title: '古い', updatedAt: '2000-01-01T00:00:00Z' }),
        () => ({ ...base, translators: [validPerson(r)] }),
        () => ({ ...base, id: `copy-${r.int(1000)}` }),
        () => ({ ...base, ...randomReference(r), id: base.id }),
        () => base
      ])();
    });
    return { existing, imported };
  };
  forEachCase('planImport', build, ({ existing, imported }) => {
    const snapshot = roundTrip(existing);
    let count = 0;
    // 本物（uuid）と違い、ファイルに書かれたIDと重なりうる作り方にして、重なったときも消えないことを確かめる
    const plan = planImport(existing, imported, () => `id-${count++}`);
    assert.deepEqual(roundTrip(existing), snapshot, '渡した一覧そのものを書き換えている');
    if (!Array.isArray(imported)) {
      assert.deepEqual(plan.next, existing);
      assert.equal(plan.added + plan.updated + plan.unchanged + plan.duplicates, 0);
      return;
    }
    assert.equal(plan.added + plan.updated + plan.unchanged + plan.duplicates + plan.invalid, imported.length, '件数の内訳が合わない');
    assert.equal(plan.next.length, existing.length + plan.added);
    let replaced = 0;
    existing.forEach((ref, index) => {
      const next = plan.next[index];
      if (next === ref) return;
      replaced += 1;
      assert.equal(next.id, ref.id, '登録済みの文献が別の文献に置き換わっている');
      const restoresTranslators = ref.type === 'translation' && timeOf(next) === timeOf(ref) && !hasNamedPerson(ref.translators) && hasNamedPerson(next.translators);
      assert.ok(timeOf(next) > timeOf(ref) || restoresTranslators, '新しくない内容で上書きしている');
    });
    assert.equal(replaced, plan.updated);
    const existingIds = new Set(existing.map(ref => ref.id));
    plan.next.slice(existing.length).forEach(ref => {
      assert.ok(!existingIds.has(ref.id));
      assert.ok(ref.importedAt);
    });
    assert.equal(new Set(plan.next.map(ref => ref.id)).size, plan.next.length, 'IDが重複している');
  });
});

test('元に戻すと、まとめて変更する前の一覧に戻る', () => {
  const build = (r) => {
    const previous = validateAndCleanData(randomReferenceList(r)).cleaned;
    let next = previous
      .filter(() => r.chance(0.7))
      .map(ref => (r.chance(0.3) ? { ...ref, ...randomReference(r), id: ref.id } : ref));
    const added = validateAndCleanData(randomReferenceList(r)).cleaned.map((ref, index) => ({ ...ref, id: `added-${index}` }));
    added.forEach(ref => next.splice(r.int(next.length + 1), 0, ref));
    if (r.chance(0.2)) next = [];
    return { previous, next };
  };
  forEachCase('createUndo', build, ({ previous, next }) => {
    const snapshot = roundTrip(previous);
    assert.deepEqual(createUndo(previous, next)(next), previous);
    assert.deepEqual(roundTrip(previous), snapshot);
  });
});

const FRAGMENTS = ['```json\n', '```', '```JSON', '\n```\n', '[', ']', '{', '}', ',', ':', '"type"', '"japanese-book"', '"authors"', '"references"', 'null', '1e400', '"\\ud800"', '\\', '"', ' ', '\n', 'AIの返答です。', '上のコードブロックをコピーして', '[[[[[[', '}}}}', ',]'];

const randomReply = (r) => r.pick([
  () => JSON.stringify(randomTopLevel(r)) ?? '',
  () => `読み取りました。\n\`\`\`json\n${JSON.stringify(randomTopLevel(r), null, 2)}\n\`\`\`\n上のコードブロックをコピーしてください。`,
  () => `\`\`\`json\n${(JSON.stringify(randomReferenceList(r)) ?? '').slice(0, r.int(400))}`,
  () => Array.from({ length: r.int(40) }, () => r.pick(FRAGMENTS)).join(''),
  () => Array.from({ length: r.int(20) }, () => randomString(r)).join(''),
  () => `[${Array.from({ length: r.int(5) }, () => JSON.stringify(randomReference(r)) + ',').join('')}]`,
  () => '`'.repeat(r.int(2000)) + '[' + 'x'.repeat(r.int(2000)),
  () => '['.repeat(r.int(5000)) + ']'.repeat(r.int(5000)),
  () => '```json\n'.repeat(r.int(500)) + '{"type":"website"}',
  () => randomString(r)
])();

test('AIの返答がどんな文字列でも落ちず、種類が分かり項目が種類に合う文献だけを取り出す', () => {
  forEachCase('readAiReply', randomReply, (reply, r) => {
    const result = readAiReply(reply, new Date(2026, 0, 5));
    assert.ok(Array.isArray(result.candidates));
    assert.equal(typeof result.invalidCount, 'number');
    assert.equal(typeof result.error, 'string');
    result.candidates.forEach(({ reference, note }) => {
      assert.ok(Object.prototype.hasOwnProperty.call(REFERENCE_TYPES, reference.type), `知らない種類 ${reference.type}`);
      const allowed = allowedKeysFor(reference.type);
      Object.keys(reference).forEach(key => assert.ok(allowed.has(key), `種類にない項目 ${key}`));
      assert.equal(Object.getPrototypeOf(reference), Object.prototype);
      assert.equal(typeof note, 'string');
      assert.deepEqual(sanitizeReference(reference), reference);
      assertSurvivesSave(reference);
      if (!reply.includes('[object Object]')) {
        Object.values(reference).flat().forEach(value => assert.ok(!JSON.stringify(value).includes('[object Object]'), '「[object Object]」が入っている'));
      }
      const migrated = migrateReferenceData(reference);
      assertCleanOutput(formatReference(migrated), reference, 'formatReference');
      assertCleanOutput(formatCitation(migrated, '5'), reference, 'formatCitation');
      assert.equal(typeof findReferenceProblems(reference), 'object');
    });
    // 画面の欄が空のときなど、文字列以外が来ても落ちない
    readAiReply(r.pick([undefined, null, 5, {}, []]));
  });
});

test('とても大きい返答や、閉じていないコードブロックが続く返答でも、すぐに読み終える', () => {
  const huge = [
    `\`\`\`json\n${JSON.stringify(Array.from({ length: 2000 }, (_, i) => ({ type: 'japanese-book', title: `T${i}`, authors: [{ lastName: '山田' }] })))}\n\`\`\``,
    '```'.repeat(30000),
    '```json\n'.repeat(20000),
    `${'['.repeat(100000)}${']'.repeat(100000)}`,
    `${',  '.repeat(50000)}]`,
    `{${'"a":1,'.repeat(50000)}}`,
    'x'.repeat(1000000)
  ];
  huge.forEach(reply => {
    const started = Date.now();
    readAiReply(reply);
    assert.ok(Date.now() - started < 2000, `読み終えるのに時間がかかりすぎる（${reply.slice(0, 20)}…）`);
  });
});

// ---- ブラウザの保存領域（localStorage）の代わり ----
const createStorage = ({ failOnSet = false } = {}) => {
  const items = new Map();
  return {
    items,
    getItem: (key) => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => {
      if (failOnSet) throw new Error('QuotaExceededError');
      items.set(key, String(value));
    },
    removeItem: (key) => items.delete(key)
  };
};

const randomStoredText = (r) => r.pick([
  () => JSON.stringify(randomTopLevel(r)) ?? 'undefined',
  () => JSON.stringify(randomReferenceList(r)),
  () => (JSON.stringify(randomReferenceList(r)) ?? '').slice(0, r.int(200)),
  () => randomString(r),
  () => r.pick(['null', 'true', '0', '""', '{}', '[]', '[null]', '{"0":{"id":"a"}}', ''])
])();

test('保存領域に何が入っていても、読み込みは落ちず、読めなかった内容は退避してから知らせる', () => {
  const KEY = 'refs';
  forEachCase('readStoredReferences / saveToStorage', randomStoredText, (text, r) => {
    const failOnSet = r.chance(0.2);
    const storage = createStorage({ failOnSet });
    globalThis.localStorage = storage;
    storage.items.set(KEY, text);
    const loaded = readStoredReferences(KEY);
    assert.ok(Array.isArray(loaded.references));
    let parsed;
    try { parsed = JSON.parse(text); } catch (error) { parsed = undefined; }
    if (text && !Array.isArray(parsed)) {
      assert.equal(loaded.problem, 'unreadable');
      if (!failOnSet) assert.equal(storage.items.get(`${KEY}${CORRUPT_BACKUP_SUFFIX}`), text, '読めなかった内容を退避していない');
    }
    if (Array.isArray(parsed)) {
      assert.equal(loaded.problem, null);
      assert.equal(loaded.references.length, validateAndCleanData(parsed).cleaned.length);
    }

    // 読み込んだ内容を保存し直して、もう一度読むと同じ内容になる
    const saved = saveToStorage(KEY, loaded.references);
    assert.equal(typeof saved, 'boolean');
    if (saved) assert.deepEqual(readStoredReferences(KEY).references, loaded.references);
    assert.equal(typeof saveToStorage(KEY, randomTopLevel(r)), 'boolean');

    // 保存領域そのものが使えないとき
    globalThis.localStorage = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('SecurityError'); } };
    assert.equal(readStoredReferences(KEY).problem, 'unavailable');
    assert.equal(saveToStorage(KEY, loaded.references), false);
  });
});

test('最後にファイルに保存した記録が壊れていても、落ちず「NaN日前」などを出さない', () => {
  forEachCase('backupStatus', randomStoredText, (text, r) => {
    globalThis.localStorage = createStorage();
    globalThis.localStorage.setItem('referenceApp:lastBackup', r.chance(0.5)
      ? text
      : JSON.stringify({ exportedAt: randomValue(r), fingerprint: randomValue(r) }) ?? '');
    const backup = readLastBackup();
    if (backup) assertCleanOutput(describeElapsedDays(backup.exportedAt), {}, 'describeElapsedDays');
    assert.equal(typeof fingerprintReferences(randomTopLevel(r)), 'string');
    assert.ok(saveLastBackup(randomReferenceList(r)).exportedAt);
  });
});

test('典拠データの応答が想定外の形でも、読み仮名の候補は文字列だけを返すか、読み取れなかったことを知らせる', async () => {
  const originalFetch = globalThis.fetch;
  try {
    for (let index = 0; index < Math.min(CASES, 200); index += 1) {
      const seed = BASE_SEED + index;
      const r = makeRandom(seed);
      const bindings = r.pick([
        () => Array.from({ length: r.int(6) }, () => r.pick([
          () => ({ label: { value: `山田${r.pick(['', ', 太郎', ', 太郎, 1900-1980', '太郎'])}` }, yomi: { value: r.pick(['ヤマダ, タロウ', '', 'ヤマダ']) } }),
          () => ({ label: randomValue(r), yomi: randomValue(r) }),
          () => ({ label: { value: randomValue(r) }, yomi: { value: randomValue(r) } }),
          () => randomValue(r)
        ])()),
        () => randomValue(r)
      ])();
      const body = r.chance(0.8) ? { results: { bindings } } : randomValue(r);
      globalThis.fetch = async () => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => body });
      const target = r.pick([
        () => ({ kind: 'person', lastName: '山田', firstName: `${seed}` }),
        () => ({ kind: 'organization', name: `文部科学省${seed}` }),
        () => ({ kind: r.pick(['person', 'organization']), name: randomValue(r), lastName: randomValue(r), firstName: randomValue(r) })
      ])();
      try {
        canLookupReading(target);
        let candidates;
        try {
          candidates = await lookupReadingCandidates(target);
        } catch (error) {
          assert.equal(error.name, 'ApiError', `ApiError 以外の失敗: ${error.stack}`);
          continue;
        }
        assert.ok(Array.isArray(candidates));
        candidates.forEach(candidate => {
          assert.equal(typeof candidate.label, 'string');
          assert.equal(typeof candidate.reading, 'string');
        });
      } catch (error) {
        error.message = `lookupReadingCandidates\n再現: ROBUSTNESS_SEED=${seed} ROBUSTNESS_CASES=1 npm test\n対象: ${describeInput(target)}\n応答: ${describeInput(body)}\n${error.message}`;
        throw error;
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});
