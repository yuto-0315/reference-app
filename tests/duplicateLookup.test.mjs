// 覚えておく版の重複判定が、dataUtils の findDuplicate と同じ結果になるかを確かめる
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findDuplicate } from '../src/utils/dataUtils.js';
import { findDuplicateCached } from '../src/utils/duplicateLookup.js';

const sample = JSON.parse(readFileSync(new URL('../references_2025-12-14_test.json', import.meta.url), 'utf8'));

test('サンプルの全件で、findDuplicate と同じ文献を返す', () => {
  sample.forEach(ref => {
    // IDが違っても内容が同じなら見つかる
    const copy = { ...ref, id: 'other-id' };
    assert.equal(findDuplicateCached(sample, copy), findDuplicate(sample, copy));
    // 2回目（覚えた文字列を使う）も同じ
    assert.equal(findDuplicateCached(sample, copy), findDuplicate(sample, copy));
  });
  const unique = { ...sample[0], id: 'x', title: 'どこにもない書名' };
  assert.equal(findDuplicateCached(sample, unique), null);
  assert.equal(findDuplicate(sample, unique), null);
});

test('同じIDの文献は内容が違っても見つかり、配列でない・空の入力では null を返す', () => {
  const changed = { ...sample[1], title: '別の書名' };
  assert.equal(findDuplicateCached(sample, changed), sample[1]);
  assert.equal(findDuplicateCached(null, changed), null);
  assert.equal(findDuplicateCached(sample, null), null);
});
