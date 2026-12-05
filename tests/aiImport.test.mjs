// AIの返答から文献を取り出す処理を確かめる（返答の形が多少崩れていても読み取り、余計な値は持ち込まない）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAiPrompt, readAiReply, PASTE_FIELD_LABEL } from '../src/utils/aiImport.js';
import { REFERENCE_TYPES } from '../src/utils/formatters.js';
import { findReferenceProblems } from '../src/utils/validation.js';

test('指示文に、すべての文献の種類と貼り付け先の欄の名前が入っている', () => {
  const prompt = buildAiPrompt();
  Object.keys(REFERENCE_TYPES).forEach(type => assert.match(prompt, new RegExp(`"${type}"`)));
  assert.match(prompt, new RegExp(PASTE_FIELD_LABEL));
});

test('返答全体を貼り付けても、コードブロックの中のJSONを読み取る（最後の「,」も許す）', () => {
  const reply = [
    '資料から2件読み取りました。',
    '```json',
    '[',
    '  { "type": "japanese-book", "authors": [{ "lastName": "山田", "firstName": "太郎", "reading": "" }], "title": "音楽教育の研究", "publisher": "音楽之友社", "year": "2020", "note": "" },',
    '  { "type": "japanese-journal", "authors": [{ "lastName": "岡本", "firstName": "千佳" }], "title": "論文", "journalName": "雑誌", "year": 2017, "pages": "15-28", "note": "巻号が読み取れません" },',
    ']',
    '```',
    `上のコードブロックをコピーし、『${PASTE_FIELD_LABEL}』欄に貼り付けてください。`
  ].join('\n');
  const { candidates, error } = readAiReply(reply);
  assert.equal(error, '');
  assert.equal(candidates.length, 2);
  assert.equal(candidates[0].reference.year, 2020);
  assert.deepEqual(candidates[1].reference.authors, [{ lastName: '岡本', firstName: '千佳', reading: '' }]);
  assert.equal(candidates[1].note, '巻号が読み取れません');
});

test('種類にない項目やIDは持ち込まず、文字列の欄に来た人名の配列は「・」でつなぐ', () => {
  const { candidates } = readAiReply(JSON.stringify({
    type: 'japanese-book', id: 'x', createdAt: '2000', script: '<b>', authors: [{ lastName: '山田', firstName: '太郎' }],
    title: 'T', publisher: 'P', year: 2020, editors: [{ lastName: '鈴木', firstName: '花子' }, '佐藤一郎']
  }));
  const { reference } = candidates[0];
  assert.equal(reference.editors, '鈴木花子・佐藤一郎');
  assert.equal('id' in reference || 'createdAt' in reference || 'script' in reference, false);
  assert.deepEqual(findReferenceProblems(reference), {});
});

test('{ "references": [...] } で包まれていても読み取り、種類の分からないものは数だけ返す', () => {
  const { candidates, invalidCount } = readAiReply('{"references":[{"type":"website","organization":"文化庁","title":"T","url":"https://example.com"},{"type":"paper"}]}', new Date(2026, 0, 5));
  assert.equal(candidates.length, 1);
  assert.equal(invalidCount, 1);
  assert.equal(candidates[0].reference.accessDate, '2026-01-05');
});

test('翻訳書の訳者は人名の一覧のまま受け取る', () => {
  const { candidates } = readAiReply('[{"type":"translation","translators":[{"lastName":"戸口","firstName":"幸策"}]}]');
  assert.deepEqual(candidates[0].reference.translators, [{ lastName: '戸口', firstName: '幸策', reading: '' }]);
});

test('JSONがない・文献がないときは、次にすることが分かるメッセージを返す', () => {
  assert.match(readAiReply('').error, /貼り付けて/);
  assert.match(readAiReply('すみません、読み取れませんでした').error, /JSONが見つかりません/);
  assert.match(readAiReply('```json\n[]\n```').error, /登録できる文献が見つかりません/);
});

test('人名の欄に文字列で返ってきても捨てず、姓と名に分けるよう案内する', () => {
  const { candidates } = readAiReply('[{"type":"japanese-book","authors":"山田太郎","title":"T","publisher":"P","year":2020}]');
  const { reference } = candidates[0];
  assert.deepEqual(reference.authors, [{ lastName: '山田太郎', firstName: '', reading: '' }]);
  assert.match(findReferenceProblems(reference)['authors.0.firstName'], /姓と名に分けて/);
});
