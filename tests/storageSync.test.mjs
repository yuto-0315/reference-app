import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeReferenceLists, isSameReference } from '../src/utils/storageSync.js';

const ref = (id, title, updatedAt = '2025-01-01T00:00:00.000Z') => ({ id, type: 'japanese-book', title, updatedAt });

test('別のタブで追加した文献と、このタブで追加した文献の両方を残す（保存されている順のあとに足す）', () => {
  const base = [ref('a', 'A')];
  const ours = [ref('a', 'A'), ref('b', 'B')];
  const theirs = [ref('a', 'A'), ref('c', 'C')];
  assert.deepEqual(mergeReferenceLists(base, ours, theirs).map(r => r.id), ['a', 'c', 'b']);
});

test('並び順は保存されている順に合わせる（2つのタブが互いに保存し直し続けないように）', () => {
  const a = ref('a', 'A');
  const b = ref('b', 'B');
  const merged = mergeReferenceLists([a, b], [b, a], [a, b]);
  assert.deepEqual(merged.map(r => r.id), ['a', 'b']);
  // 合わせた結果をもう一方のタブで合わせ直しても、同じ並びのまま
  assert.deepEqual(mergeReferenceLists(merged, [a, b], merged).map(r => r.id), ['a', 'b']);
});

test('別のタブで削除した文献は、このタブで変えていなければ消す', () => {
  const base = [ref('a', 'A'), ref('b', 'B')];
  const ours = [ref('a', 'A'), ref('b', 'B'), ref('c', 'C')];
  const theirs = [ref('a', 'A')];
  assert.deepEqual(mergeReferenceLists(base, ours, theirs).map(r => r.id), ['a', 'c']);
});

test('このタブで削除した文献は、別のタブで変えていなければ戻さない', () => {
  const base = [ref('a', 'A'), ref('b', 'B')];
  const ours = [ref('a', 'A')];
  const theirs = [ref('a', 'A'), ref('b', 'B'), ref('c', 'C')];
  assert.deepEqual(mergeReferenceLists(base, ours, theirs).map(r => r.id), ['a', 'c']);
});

test('削除と編集が重なったときは、編集した内容を残す', () => {
  const base = [ref('a', 'A')];
  const edited = ref('a', 'A2', '2025-02-01T00:00:00.000Z');
  assert.deepEqual(mergeReferenceLists(base, [edited], []), [edited]);
  assert.deepEqual(mergeReferenceLists(base, [], [edited]), [edited]);
});

test('片方だけが編集した文献は、編集した側の内容にする', () => {
  const base = [ref('a', 'A')];
  const theirEdit = ref('a', 'A-theirs', '2025-02-01T00:00:00.000Z');
  assert.equal(mergeReferenceLists(base, [ref('a', 'A')], [theirEdit])[0].title, 'A-theirs');
  assert.equal(mergeReferenceLists(base, [theirEdit], [ref('a', 'A')])[0].title, 'A-theirs');
});

test('両方で編集した文献は、更新日時の新しいほうにする', () => {
  const base = [ref('a', 'A')];
  const older = ref('a', 'old', '2025-02-01T00:00:00.000Z');
  const newer = ref('a', 'new', '2025-03-01T00:00:00.000Z');
  assert.equal(mergeReferenceLists(base, [older], [newer])[0].title, 'new');
  assert.equal(mergeReferenceLists(base, [newer], [older])[0].title, 'new');
});

test('中身が同じなら、キーの順番が違ってもこのタブのオブジェクトを使う', () => {
  const ours = [{ id: 'a', title: 'A', type: 'japanese-book' }];
  const theirs = [{ type: 'japanese-book', title: 'A', id: 'a' }];
  assert.equal(mergeReferenceLists(theirs, ours, theirs)[0], ours[0]);
  assert.ok(isSameReference({ a: 1, b: [{ x: 1, y: 2 }] }, { b: [{ y: 2, x: 1 }], a: 1 }));
  assert.ok(!isSameReference({ a: 1 }, { a: 2 }));
});

test('保存されていたデータがなくても（base が空でも）落ちない', () => {
  assert.deepEqual(mergeReferenceLists(null, [ref('a', 'A')], undefined).map(r => r.id), ['a']);
});

test('保存されている文字列と合わせるとき、整える前の形（出版年が文字列）でも変えたとみなさない', async () => {
  const { mergeWithStoredText } = await import('../src/utils/storageSync.js');
  const saved = { id: 'a', type: 'japanese-book', title: 'A', year: 2020, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' };
  const ours = [{ ...saved, year: '2020' }];
  // 別のタブで a を削除し、b を追加した
  const theirs = [{ ...saved, id: 'b', title: 'B' }];
  const merged = mergeWithStoredText(ours, JSON.stringify([saved]), JSON.stringify(theirs));
  assert.deepEqual(merged.map(r => r.id), ['b']);
  // このタブで追加した文献は、元のオブジェクトのまま残る
  const added = { ...saved, id: 'c', year: '2021' };
  const merged2 = mergeWithStoredText([...ours, added], JSON.stringify([saved]), JSON.stringify([saved]));
  assert.equal(merged2[1], added);
  assert.equal(merged2[0], ours[0]);
});

test('保存されている内容が読めないときは合わせない（null を返す）', async () => {
  const { mergeWithStoredText } = await import('../src/utils/storageSync.js');
  assert.equal(mergeWithStoredText([], '[]', '{broken'), null);
  assert.deepEqual(mergeWithStoredText([], '[]', null), []);
});
