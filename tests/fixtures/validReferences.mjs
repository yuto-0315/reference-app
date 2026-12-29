// 正しい形の文献（すべての種類）。堅牢化の前後で参考文献一覧・引用の出力が変わらないことを確かめるのに使う
const person = (lastName, firstName, reading = '') => ({ lastName, firstName, reading });

export const VALID_REFERENCES = [
  { id: 'v1', type: 'japanese-book', authors: [person('山田', '太郎', 'やまだたろう')], title: '音楽教育の研究', publisher: '音楽之友社', year: 2020, createdAt: '2024-01-01T00:00:00Z' },
  { id: 'v2', type: 'japanese-book', authors: [person('山田', '太郎'), person('鈴木', '花子'), person('佐藤', '一郎'), person('高橋', '次郎')], title: '合唱指導', publisher: '教育芸術社', year: 2020, editors: '田中', translators: '戸口幸策', isbn: '978-4-00-000000-0', createdAt: '2024-01-02T00:00:00Z' },
  { id: 'v3', type: 'japanese-book', authors: [person('文部省', ''), person('', '')], title: 'T', publisher: 'P', year: '1950', yearSuffix: 'b' },
  { id: 'v4', type: 'japanese-journal', authors: [person('岡本', '千佳')], title: '論文', editorialOrganization: '音楽教育史学会 編', journalName: '雑誌', volume: '第3巻', issue: '47', year: 2017, pages: 'pp.15~28頁' },
  { id: 'v5', type: 'japanese-journal', authors: [person('権藤', '敦子'), person('小山', '英恵')], title: '昭和初期', journalName: '音楽教育史研究', issue: '８', year: 2005, pages: 9 },
  { id: 'v6', type: 'japanese-chapter', authors: [person('河口', '道朗')], title: '音楽教育の理論', editors: '日本音楽教育学会 編', bookTitle: '音楽教育学の未来', publisher: '音楽之友社', year: 2009, pages: '3-20' },
  { id: 'v7', type: 'organization-book', organization: '文部科学省', organizationReading: 'もんぶかがくしょう', title: '小学校学習指導要領解説 音楽編', year: 2017, url: 'https://www.mext.go.jp/' },
  { id: 'v8', type: 'english-book', authors: [person('Grout', 'Donald J.'), person('Palisca', 'Claude V.')], title: 'A History of Western Music', publisherLocation: 'New York', publisher: 'Norton', year: 1960 },
  { id: 'v9', type: 'english-book', authors: [person('UNESCO', '')], title: 'Report', publisherLocation: 'Paris', publisher: 'UNESCO', year: 2001 },
  { id: 'v10', type: 'english-journal', authors: [person('Smith', 'John'), person('Doe', 'Jane'), person('Roe', 'R.'), person('Poe', 'E.')], title: 'Music', journalName: 'Journal', volume: '３', issue: '2', year: 2001, pages: '１２-３４' },
  { id: 'v11', type: 'english-chapter', authors: [person('Elliott', 'David')], title: 'Chapter', bookTitle: 'Praxial Music Education', publisherLocation: 'Oxford', publisher: 'OUP', year: 2005, pages: 'pp. 3–25' },
  {
    id: 'v12', type: 'translation',
    originalAuthors: [person('グラウト', 'ドナルド', 'ぐらうと'), person('パリスカ', 'クロード')],
    originalAuthorsEnglish: [person('Grout', 'Donald J.'), person('Palisca', 'Claude V.')],
    translators: [person('戸口', '幸策'), person('津上', '英輔')],
    title: '西洋音楽史', publisher: '音楽之友社', year: 1998,
    originalTitle: 'A History of Western Music', originalPublisherLocation: 'New York', originalPublisher: 'Norton', originalYear: 1996
  },
  // 以前の形式の翻訳書（原著者が姓・名の項目、訳者が文字列）
  { id: 'v13', type: 'translation', originalAuthorLastName: 'グラウト', originalAuthorFirstName: 'ドナルド', translatorNames: '服部幸三・戸口幸策', title: '西洋音楽史', publisher: '音楽之友社', year: 1969, originalTitle: 'A History', originalPublisherLocation: 'New York', originalPublisher: 'Norton', originalYear: 1960 },
  { id: 'v14', type: 'translation', originalAuthors: [person('ボナー', 'ジェームズ')], translators: '服部幸三・戸口幸策', title: 'T', publisher: 'P', year: 1970, originalTitle: 'O', originalPublisherLocation: 'L', originalPublisher: 'OP', originalYear: 1965 },
  { id: 'v15', type: 'dictionary', authors: [person('皆川', '達夫')], title: 'グレゴリオ聖歌', dictionaryTitle: '音楽大事典', volume: '第2巻', publisher: '平凡社', year: 1982, pages: '700-701' },
  { id: 'v16', type: 'dictionary', authors: [person('皆川', '達夫')], title: '項目', dictionaryTitle: '事典', volume: 12, publisher: '平凡社', year: 1982, pages: '7' },
  { id: 'v17', type: 'score-domestic', composer: '滝廉太郎', composerReading: 'たきれんたろう', title: '荒城の月', collectionTitle: '日本歌曲集', editor: '山田耕筰', publisherLocation: '東京', publisher: '全音楽譜出版社', year: 1990 },
  { id: 'v18', type: 'score-foreign', composer: 'Bach, J. S.', title: 'Partita', collectionTitle: 'Werke', editor: 'Ed. X', catalogNumber: 'BA 5116', publisherLocation: 'Kassel', publisher: 'Bärenreiter', year: 1958 },
  { id: 'v19', type: 'website', organization: '文化庁', organizationReading: 'ぶんかちょう', title: '文化芸術', url: 'https://www.bunka.go.jp/', accessDate: '2020-02-11' },
  { id: 'v20', type: 'website', organization: '文化庁', title: '別ページ', url: 'https://www.bunka.go.jp/a', accessDate: '2021-12-01', yearSuffix: 'b' },
  { id: 'v21', type: 'audiovisual', composer: '武満徹', title: 'ノヴェンバー・ステップス', performers: '小澤征爾', label: 'RCA', catalogNumber: 'BVCC-1', mediaType: 'CD', trackNumber: '3', recordingYear: 1967, releaseYear: 1990 },
  { id: 'v22', type: 'audiovisual', composer: '武満徹', title: '弦楽のためのレクイエム', performers: '岩城宏之', label: 'Denon', catalogNumber: 'COCO-1', mediaType: 'CD', releaseYear: 1990 },
  // 種類のない古いデータ（日本語書籍として表示される）と、著者が古い形式のもの
  { id: 'v23', authorLastName: '山田', authorFirstName: '耕筰', title: '古い形式', publisher: 'P', year: 1930 }
];
