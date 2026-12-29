// 正しい形の文献では、壊れたデータへの備えを加えても、参考文献一覧・引用（ページ「5」）・a,b,c・並べ替えの読み・
// 保存される形が変わっていないことを確かめる。基準（fixtures/validOutputBaseline.json）は備えを加える前のコードで記録した
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeOutputs } from './fixtures/computeOutputs.mjs';

const baseline = JSON.parse(readFileSync(new URL('./fixtures/validOutputBaseline.json', import.meta.url), 'utf8'));

test('サンプルの保存データ（references_2025-12-14_test.json）の出力が、以前と1文字も変わらない', () => {
  const { sampleFile } = JSON.parse(JSON.stringify(computeOutputs()));
  assert.equal(sampleFile.length, 34);
  assert.deepEqual(sampleFile, baseline.sampleFile);
});

test('すべての種類の正しい文献の出力が、以前と1文字も変わらない', () => {
  const { validReferences } = JSON.parse(JSON.stringify(computeOutputs()));
  assert.deepEqual(validReferences, baseline.validReferences);
});
