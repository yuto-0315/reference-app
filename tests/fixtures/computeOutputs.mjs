// 正しい形の文献について、画面に出る文字列（参考文献一覧・引用・a,b,c・並べ替えの読み）をまとめて作る。
// 堅牢化の前に記録した結果（validOutputBaseline.json）と比べ、正しいデータの出力が変わっていないことを確かめる
import { readFileSync } from 'node:fs';
import {
  formatReference, formatCitation, migrateReferenceData, addYearSuffixes, buildSortReadingLookup, getSortReading,
  isSortReadingMissing, getYearSuffixGroupKey
} from '../../src/utils/formatters.js';
import { sanitizeReference } from '../../src/utils/dataUtils.js';
import { findReferenceProblems } from '../../src/utils/validation.js';
import { VALID_REFERENCES } from './validReferences.mjs';

const SAMPLE_FILE = new URL('../../references_2025-12-14_test.json', import.meta.url);

const describeList = (references) => {
  const lookup = buildSortReadingLookup(references);
  const suffixById = new Map(addYearSuffixes(references).map(ref => [ref.id, ref.yearSuffix || '']));
  return references.map(raw => {
    const ref = migrateReferenceData(raw);
    const withSuffix = { ...ref, yearSuffix: suffixById.get(ref.id) || '' };
    return {
      id: ref.id,
      reference: formatReference(ref),
      citation: formatCitation(ref, '5'),
      referenceWithSuffix: formatReference(withSuffix),
      citationWithSuffix: formatCitation(withSuffix, ''),
      sortReading: getSortReading(ref, lookup),
      readingMissing: isSortReadingMissing(ref, lookup),
      suffixGroup: getYearSuffixGroupKey(raw),
      sanitized: sanitizeReference(raw),
      problems: findReferenceProblems(ref)
    };
  });
};

export const computeOutputs = () => ({
  sampleFile: describeList(JSON.parse(readFileSync(SAMPLE_FILE, 'utf8'))),
  validReferences: describeList(VALID_REFERENCES)
});
