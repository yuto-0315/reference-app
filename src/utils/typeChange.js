import { getReferenceTypeFields } from './formatters';

// 著者を「執筆団体／運営団体」の欄に持つ種類
const ORGANIZATION_TYPES = ['organization-book', 'website'];
const PEOPLE_FIELD_TYPES = ['authors', 'translation-authors'];

const isBlank = (value) => value === undefined || value === null || String(value).trim() === '';
const personFullName = (person) => `${person?.lastName || ''}${person?.firstName || ''}`.trim();

/**
 * 文献の種類を変えたときに、入力済みの内容をできるだけ引き継いだ新しい入力内容を作る。
 * - 両方の種類にある項目（書名・出版年など）はそのまま引き継ぐ
 * - 同じキーでも入力形式が違う項目（訳者名：文字列／訳者：人の一覧）は壊れるので引き継がない
 * - 著者と団体名は呼び方が違うだけで同じ「書いた人」なので、入れ替える
 *   （日本語書籍で著者に「文部科学省」と入れた文献を、団体出版本に直すときに入力し直さなくてよいように）
 */
export const convertReferenceType = (data, newType) => {
  const currentFieldTypes = Object.fromEntries(getReferenceTypeFields(data.type).map(field => [field.key, field.type]));
  const newFields = getReferenceTypeFields(newType);
  const converted = { type: newType };
  newFields
    .filter(field => currentFieldTypes[field.key] === field.type && data[field.key] !== undefined)
    .forEach(field => { converted[field.key] = data[field.key]; });

  const firstAuthor = (Array.isArray(data.authors) ? data.authors : []).find(person => personFullName(person));
  if (ORGANIZATION_TYPES.includes(newType) && isBlank(converted.organization) && firstAuthor) {
    converted.organization = personFullName(firstAuthor);
    // 読み仮名が数で保存されていても落ちないよう、文字にしてから空白を除く
    if (!isBlank(firstAuthor.reading)) converted.organizationReading = String(firstAuthor.reading).replace(/\s+/g, '');
  }

  const hasAuthorsField = newFields.some(field => field.key === 'authors');
  if (hasAuthorsField && !converted.authors?.length && ORGANIZATION_TYPES.includes(data.type) && !isBlank(data.organization)) {
    // 団体の名前は姓と名に分けられないため、姓の欄にまとめて入れる（入力画面で分け方を案内する）
    converted.authors = [{ lastName: data.organization, firstName: '', reading: data.organizationReading || '' }];
  }

  // 人の一覧の欄は、空でも1人分の入力欄を出す
  newFields
    .filter(field => PEOPLE_FIELD_TYPES.includes(field.type) && !converted[field.key]?.length)
    .forEach(field => { converted[field.key] = [{ lastName: '', firstName: '', reading: '' }]; });
  return converted;
};
