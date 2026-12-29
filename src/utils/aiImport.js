// AIチャット（ChatGPT・Gemini・Claude など）に資料を読み取らせて、文献を登録するための処理。
// 指示文はアプリの項目定義から作るので、項目を増やしても指示文を書き直す必要はない
import { REFERENCE_TYPES, REFERENCE_TYPE_HINTS, getReferenceTypeFields, toText } from './formatters';
import { sanitizeReference, isKnownReferenceType } from './dataUtils';

export const PASTE_FIELD_LABEL = 'AIの返答を貼り付け';
const PEOPLE_FIELD_TYPES = ['authors', 'translation-authors'];

const describeValue = (field) => {
  if (PEOPLE_FIELD_TYPES.includes(field.type)) return '人名の配列';
  if (field.type === 'number') return '西暦の数値';
  if (field.type === 'date') return '"YYYY-MM-DD"';
  return '文字列';
};

const describeType = (type) => {
  const fieldLines = getReferenceTypeFields(type).map(field =>
    `- ${field.key}：${field.label}（${describeValue(field)}${field.required ? '・必須' : ''}）`
  );
  return [`## "${type}"：${REFERENCE_TYPES[type]}（${REFERENCE_TYPE_HINTS[type]}）`, ...fieldLines].join('\n');
};

export const buildAiPrompt = () => `あなたは、音楽領域の卒業論文の参考文献を登録する手伝いをします。
このあと送る資料（PDF・画像など）から書誌情報を読み取り、下の形式のJSONを作ってください。資料がまだなければ、送るよう頼んでください。

# 守ること
- 資料に書かれている情報だけを使い、推測で補わないこと。読み取れない項目は空文字 "" にし、note にそのことを書くこと。
- 資料に複数の文献が載っている場合（参考文献リストなど）は、1文献を配列の1要素にすること。
- 返答は次の2つだけにすること。
  1. \`\`\`json で始まるコードブロック1つ（JSONの中にコメントを書かない。キー名は下のとおり英語のまま）
  2. コードブロックのあとに、次の文をそのまま書く：「上のコードブロックをコピーして、参考文献管理アプリの『${PASTE_FIELD_LABEL}』欄に貼り付けてください。」

# JSONの形
[
  { "type": "japanese-book", "authors": [{ "lastName": "山田", "firstName": "太郎", "reading": "" }], "title": "…", "publisher": "…", "year": 2020, "note": "" }
]
- type：下の種類から、資料に最も合うものを1つ選ぶ。
- note：利用者に確かめてほしいこと（読み取れなかった項目、種類の選び方に迷ったことなど）。なければ ""。
- 人名の配列：[{ "lastName": "姓", "firstName": "名", "reading": "読み仮名" }] の形。著者が複数なら資料に載っている順に並べる。
  - reading は、資料にふりがなが書かれているときだけ「せい めい」のようにひらがなで入れ、なければ "" にする。
  - 欧米の人名は lastName に姓（family name）、firstName に名とミドルネームを入れる。
- 文字列の「編者名」「訳者名」が複数なら「・」でつなぐ（例："山田太郎・鈴木花子"）。「編」「訳」は付けない。
- 年は西暦の数値（例：2020）。和暦で書かれていれば西暦に直す。
- ページは範囲を "45-58" の形にする（「pp.」「頁」は付けない）。
- 団体（省庁・学会など）が著者の本は "organization-book"、ウェブページは "website" を選ぶ。
- 外国語の本を日本語に訳した本は "translation" を選び、原書の情報も入れる。

# 文献の種類と項目
${Object.keys(REFERENCE_TYPES).map(describeType).join('\n\n')}
`;

// 返答の中からJSONを取り出す。コードブロックがあればその中身、なければ最初の [ か { から最後の ] か } まで
const extractJsonText = (replyText) => {
  const codeBlocks = [...replyText.matchAll(/```[a-zA-Z]*\s*\n?([\s\S]*?)```/g)].map(match => match[1].trim());
  const jsonBlock = codeBlocks.find(block => /^[[{]/.test(block));
  if (jsonBlock) return jsonBlock;
  const start = replyText.search(/[[{]/);
  const end = Math.max(replyText.lastIndexOf(']'), replyText.lastIndexOf('}'));
  return start !== -1 && end > start ? replyText.slice(start, end + 1) : '';
};

const parseJson = (jsonText) => {
  try {
    return JSON.parse(jsonText);
  } catch (error) {
    // AIは最後の要素のあとに「,」を残すことがあるため、取り除いて読み直す
    return JSON.parse(jsonText.replace(/,(\s*[\]}])/g, '$1'));
  }
};

// 姓や名にオブジェクトが入っていても「[object Object]」とつながないよう、文字と数だけを使う
const toPersonName = (person) => (typeof person === 'string' ? person : `${toText(person?.lastName)}${toText(person?.firstName)}`);

// 種類の項目に合う値だけを残す。文字列の欄に人名の配列が来たときは「・」でつなぐ。
// 人名の欄に文字列が来たときは捨てずに1人分として残し、確認画面で姓と名に分けてもらう
const toFieldValue = (field, value) => {
  if (PEOPLE_FIELD_TYPES.includes(field.type)) {
    if (Array.isArray(value)) return value;
    return typeof value === 'string' && value.trim() ? [value.trim()] : undefined;
  }
  if (Array.isArray(value)) return value.map(toPersonName).filter(Boolean).join('・');
  if (field.type === 'number' && typeof value === 'string' && /^\s*\d{4}\s*$/.test(value)) return Number(value);
  if (typeof value === 'number') return field.type === 'number' ? value : String(value);
  return typeof value === 'string' ? value.trim() : undefined;
};

const localIsoDate = (date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-');

const toCandidate = (item, today) => {
  if (!item || typeof item !== 'object' || Array.isArray(item) || !isKnownReferenceType(item.type)) return null;
  const reference = { type: item.type };
  getReferenceTypeFields(item.type).forEach(field => {
    const value = toFieldValue(field, item[field.key]);
    if (value !== undefined && value !== '') reference[field.key] = value;
  });
  // 人名の形（姓・名・読みの文字列）は保存時と同じ方法でそろえる
  const sanitized = sanitizeReference(reference);
  // 閲覧した日は資料に書かれていないので、追加フォームと同じく今日の日付にしておく
  if (sanitized.type === 'website' && !sanitized.accessDate) sanitized.accessDate = localIsoDate(today);
  return { reference: sanitized, note: typeof item.note === 'string' ? item.note.trim() : '' };
};

/**
 * AIの返答（コードブロックの中身だけでも、返答全体でもよい）から、登録する候補を取り出す
 * @returns {{ candidates: Array<{reference: Object, note: string}>, invalidCount: number, error: string }}
 */
export const readAiReply = (replyText, today = new Date()) => {
  const result = { candidates: [], invalidCount: 0, error: '' };
  // 欄が空のときなど、文字列以外が渡されても落ちないようにする
  if (typeof replyText !== 'string' || !replyText.trim()) {
    result.error = 'AIの返答を貼り付けてください';
    return result;
  }
  const jsonText = extractJsonText(replyText);
  let parsed;
  try {
    parsed = jsonText ? parseJson(jsonText) : undefined;
  } catch (error) {
    parsed = undefined;
  }
  if (parsed === undefined) {
    result.error = '返答の中に、読み取れるJSONが見つかりませんでした。AIの返答のコードブロックを、最初から最後まで欠けずにコピーできているか確かめてください';
    return result;
  }
  // { "references": [...] } のように包まれていたり、1件だけ { ... } で返ってきたりしても受け取る
  const items = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.references) ? parsed.references : [parsed];
  items.forEach(item => {
    const candidate = toCandidate(item, today);
    if (candidate) result.candidates.push(candidate);
    else result.invalidCount += 1;
  });
  if (result.candidates.length === 0) {
    result.error = '登録できる文献が見つかりませんでした。指示文をコピーし直して、AIにもう一度送ってください';
  }
  return result;
};
