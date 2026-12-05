// 文献の種類を変えたときに、入力済みの内容が引き継がれるかを確かめる
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertReferenceType } from '../src/utils/typeChange.js';

test('日本語書籍 → 団体出版本：著者名を執筆団体に、読み仮名も移す。書名・出版年はそのまま', () => {
  const book = { type: 'japanese-book', authors: [{ lastName: '文部科学省', firstName: '', reading: 'もんぶ かがくしょう' }], title: 'T', publisher: '東洋館出版社', year: 2018 };
  assert.deepEqual(convertReferenceType(book, 'organization-book'), {
    type: 'organization-book', organization: '文部科学省', organizationReading: 'もんぶかがくしょう', title: 'T', year: 2018
  });
});

test('団体出版本 → 日本語書籍：執筆団体を著者の欄に入れる', () => {
  const org = { type: 'organization-book', organization: '文化庁', organizationReading: 'ぶんかちょう', title: 'T', year: 2020 };
  assert.deepEqual(convertReferenceType(org, 'japanese-book').authors, [{ lastName: '文化庁', firstName: '', reading: 'ぶんかちょう' }]);
});

test('すでに入っている団体名は上書きしない。形式の違う項目（訳者名）は引き継がない', () => {
  const book = { type: 'japanese-book', authors: [{ lastName: '山田', firstName: '太郎' }], translators: '戸口幸策', title: 'T' };
  const translation = convertReferenceType(book, 'translation');
  assert.deepEqual(translation.translators, [{ lastName: '', firstName: '', reading: '' }]);
  assert.equal(convertReferenceType({ ...book, type: 'website', organization: '音楽之友社' }, 'organization-book').organization, '音楽之友社');
});
