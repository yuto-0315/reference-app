import { getReferenceTypeFields } from './formatters';

export const YEAR_FIELD_KEYS = ['year', 'originalYear', 'releaseYear', 'recordingYear'];
// 出版予定の本も登録できるよう、来年までは受け付ける
export const isValidYear = (value) => /^\d{4}$/.test(String(value).trim()) && Number(value) >= 1000 && Number(value) <= new Date().getFullYear() + 1;

// 空白だけの入力も未入力として扱う
export const isBlank = (value) => value === undefined || value === null || String(value).trim() === '';

const TRANSLATION_PEOPLE = [
  ['originalAuthors', '原著者（日本語表記）', '原著者（日本語）の'],
  ['originalAuthorsEnglish', '原著者（原語表記）', '原著者（原語）の'],
  ['translators', '訳者', '訳者の']
];

/**
 * 登録する前に直す必要のある項目を調べる（追加フォームと、AIで読み取った文献の確認画面で同じ基準にする）
 * @returns {Object} 項目のキー（著者は「authors.0.lastName」の形）→ 直してほしい内容
 */
export const findReferenceProblems = (reference) => {
  const problems = {};
  const fields = getReferenceTypeFields(reference.type);

  // 著者・原著者・訳者の一覧を検証する。書誌情報の取り込みなどで1人もいなくなった場合も未入力として扱う
  const validatePeople = (fieldName, listLabel, messagePrefix) => {
    const people = reference[fieldName];
    if (!Array.isArray(people) || people.length === 0) {
      problems[fieldName] = `${listLabel}を1人以上入力してください`;
      return;
    }
    people.forEach((rawPerson, index) => {
      // 手で編集したJSONなどで人の欄に null や文字列が入っていても落ちず、未入力として案内する
      const person = rawPerson && typeof rawPerson === 'object' ? rawPerson : {};
      if (isBlank(person.lastName)) {
        problems[`${fieldName}.${index}.lastName`] = `${messagePrefix}姓は必須項目です`;
      }
      if (isBlank(person.firstName)) {
        // 以前の形式のデータ（訳者など）は氏名がまとめて姓の欄に入っているため、分け方を案内する
        problems[`${fieldName}.${index}.firstName`] = isBlank(person.lastName)
          ? `${messagePrefix}名は必須項目です`
          : `${messagePrefix}名は必須項目です。姓の欄に氏名がまとめて入っている場合は、姓と名に分けて入力してください`;
      }
    });
  };

  const authorsField = fields.find(field => field.key === 'authors');
  if (authorsField) validatePeople('authors', authorsField.label, '');
  if (reference.type === 'translation') {
    TRANSLATION_PEOPLE.forEach(args => validatePeople(...args));
  }

  fields.forEach(field => {
    if (field.type === 'authors' || field.type === 'translation-authors') return; // 上で処理済み
    const value = reference[field.key];
    if (field.required && isBlank(value)) {
      problems[field.key] = `${field.label}は必須項目です`;
    }
    if (field.type === 'url' && !isBlank(value) && !/^https?:\/\/.+/.test(String(value))) {
      problems[field.key] = '有効なURLを入力してください（http://またはhttps://で始まる）';
    }
    if (YEAR_FIELD_KEYS.includes(field.key) && !isBlank(value) && !isValidYear(value)) {
      problems[field.key] = `${field.label}は西暦4桁で入力してください（例：2020）`;
    }
  });
  return problems;
};
