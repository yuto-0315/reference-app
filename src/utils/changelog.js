// アプリケーションの変更履歴
export const CHANGELOG = [
  {
    version: '2.13.0',
    date: '2026-12-29',
    changes: [
      {
        type: 'fix',
        description: '2つのタブで同時に開いて編集したとき、片方の追加・削除・編集が消えることがあった問題を修正。別のタブで直した文献を上書きするときは確認します'
      },
      {
        type: 'fix',
        description: '手で編集したファイルなどに想定外の値が入っていても、画面が落ちたり文献が消えたりしないようにしました（団体名が数字のとき、IDが重なっているときなど）'
      },
      {
        type: 'fix',
        description: '日時の入っていない古いファイルを読み込んだとき、手元で直した新しい内容を置き換えないようにしました'
      },
      {
        type: 'improvement',
        description: '一部の表示でエラーが起きても、画面全体は止まらず、その部分だけ「もう一度表示」できるようにしました'
      },
      {
        type: 'improvement',
        description: '自動でコピーできない環境では、文字を選択した状態の画面を出して、自分でコピーできるようにしました'
      },
      {
        type: 'improvement',
        description: '読み込むファイルの大きさを5MBまでにし、空のファイルや読めないファイルのときは理由を表示します（登録済みの文献は変わりません）'
      },
      {
        type: 'improvement',
        description: '文献が多いときも軽く動くようにしました。一覧は200件ずつ表示します'
      },
      {
        type: 'fix',
        description: '同じ著者・同じ年の文献が27件以上あるとき、z の次を aa、ab と続けるようにしました'
      }
    ]
  },
  {
    version: '2.12.0',
    date: '2026-12-05',
    changes: [
      {
        type: 'improvement',
        description: '画面の構成を変更。登録した文献の一覧を左に、チェックした文献の参考文献一覧を右に並べ、チェックしながら結果を確かめられるようにしました。ファイルへの保存・読み込みはヘッダーに移しました'
      },
      {
        type: 'improvement',
        description: '文献の追加は、一覧の「文献を追加」から開く入力画面に変更。最後に追加した種類で開き、追加したあとのお知らせの「続けて追加」で次の文献を入力できます'
      },
      {
        type: 'improvement',
        description: 'チェックにかかわる操作（種類ごとのチェック、すべて外す、まとめて編集）を一覧のすぐ上にまとめました。出版社・雑誌名とリンクは書名の下に表示します'
      },
      {
        type: 'feature',
        description: '「変更履歴」で、これまでのすべての変更を新しい順に見られるようにしました'
      },
      {
        type: 'improvement',
        description: 'テーマ選び・書き方ガイド・変更履歴の左に目次を追加。テーマの系統には色の目印を付けました'
      },
      {
        type: 'improvement',
        description: '編集画面で文献の種類を変えたとき、著者名と執筆団体名を入れ替えて引き継ぐようにしました（日本語書籍で登録した団体の本を、団体出版本に直すときに入力し直さなくて済みます）'
      },
      {
        type: 'fix',
        description: '同じ内容の文献がすでにあって追加できないときは、入力画面の中のボタンの上で知らせるようにしました'
      }
    ]
  },
  {
    version: '2.11.0',
    date: '2026-12-05',
    changes: [
      {
        type: 'feature',
        description: '「AIで資料から読み取る」を追加。指示文をコピーしてChatGPT・Gemini・ClaudeなどのAIチャットに資料（PDF・画像）と一緒に送り、返ってきた答えを貼り付けると登録できます。登録する前に参考文献一覧の形で確かめて、違うところは直せます'
      }
    ]
  },
  {
    version: '2.10.1',
    date: '2026-12-05',
    changes: [
      {
        type: 'fix',
        description: '2.10.0 で、翻訳書の「訳者」が保存のたびに消えていた不具合を修正。以前に「ファイルに保存」したファイルを「ファイルから読み込む」と、消えた訳者を取り戻せます'
      }
    ]
  },
  {
    version: '2.10.0',
    date: '2026-11-27',
    changes: [
      {
        type: 'fix',
        description: '参考文献一覧の細かな誤りを修正（ページ範囲の区切りを一覧は「〜」・引用は「-」にそろえる、「pp.」「頁」「第」「号」「編」の二重表記、英語の名が「J.」で終わるときの「..」、翻訳書の原著者の区切りと4名以上の「ほか」、録音年のない視聴覚資料の「・」、英語文献の全角数字）。書き方の形式そのものは変えていません'
      },
      {
        type: 'improvement',
        description: '「参考文献一覧の出力」を最初から著者名順にし、a・b の記号を一覧の「引用」と同じ付け方にそろえました。読み仮名のない文献や、a・b の組の一部だけを選んでいるときは、出力欄の上でお知らせします'
      },
      {
        type: 'fix',
        description: 'データを守る仕組みを強化：ブラウザに保存できなかったときのお知らせ、読めない保存データを消さずに残す、ファイルから読み込むときに同じ文献はより新しい内容に更新、更新・削除・読み込み・整理を「元に戻す」で戻せるように（続けて削除してもまとめて戻せます）'
      },
      {
        type: 'improvement',
        description: '追加するときに足りない項目へ自動で移動し、追加したあとも文献の種類をそのままにしました。Webサイトの閲覧日には今日の日付が入ります'
      },
      {
        type: 'improvement',
        description: 'ISBNから取り込むとき、著者名の「編」「[著]」などを外し、団体出版本は著者を執筆団体に入れるように変更。反映すると置き換わる値は確認画面に表示します'
      },
      {
        type: 'improvement',
        description: 'チェックした文献を再読み込みしても覚えておき、「全て解除」なども元に戻せるようにしました。一覧から出力欄へすぐ移れるボタンも追加'
      },
      {
        type: 'improvement',
        description: 'キーボードや読み上げで使いやすく：画面を開くとその画面に移り、閉じると元の場所に戻ります。ボタンの読み上げに対象の文献名を含めました'
      },
      {
        type: 'improvement',
        description: 'ファイル操作のボタン名を「ファイルに保存」「ファイルから読み込む」「二重登録を整理」に変更。一部の配色テーマで、メインのボタンを削除ボタンと見分けやすい色に調整'
      }
    ]
  },
  {
    version: '2.9.0',
    date: '2026-11-11',
    changes: [
      {
        type: 'feature',
        description: '著者名・団体名の読み仮名を、国立国会図書館の典拠データ（Web NDL Authorities）から調べられる「読みを調べる」ボタンを追加（フォームと「読み仮名をまとめて登録」の画面にあります。読みが1通りならそのまま入り、分かれるときは候補から選べます）'
      },
      {
        type: 'improvement',
        description: 'ISBN・論文検索でうまくいかなかったとき、原因ごとに「何が起きたか」と「次にすること」を表示するように変更（アクセスの集中、相手側の障害・メンテナンス、アクセスの拒否、応答がない、インターネットにつながっていない、など）'
      },
      {
        type: 'improvement',
        description: 'ISBNの桁数や数字の打ち間違いは、検索する前にその場で知らせるように変更'
      },
      {
        type: 'fix',
        description: '国立国会図書館サーチなどへのアクセスが集中して断られにくいよう、同じISBN・検索語は送り直さず、アクセス集中と言われたら少し待つまで送らないように変更。バーコードの読み取りで同じ検索が何度も走ることがある問題も修正'
      },
      {
        type: 'improvement',
        description: '論文の検索結果から選んだあと、詳しい情報を取得している間は「取得中」と表示し、取得できなかったときは確認画面でそのことを知らせるように変更'
      }
    ]
  },
  {
    version: '2.8.0',
    date: '2026-10-15',
    changes: [
      {
        type: 'improvement',
        description: 'ISBN・論文検索のあとに出る画面を「取得した書誌情報を確認」に変更：取得できた項目だけを表の形で表示し、閉じるボタンを追加。著者名の分け方は「前から◯文字を姓に」と分かる表示に変更'
      },
      {
        type: 'improvement',
        description: '著者の姓・名・読み仮名の入力欄を横に並べ、フォームを短く変更'
      },
      {
        type: 'improvement',
        description: 'アップデートのお知らせは変更点だけを先に表示し、検索機能の使い方は開いたときだけ表示するように変更'
      }
    ]
  },
  {
    version: '2.7.0',
    date: '2026-10-14',
    changes: [
      {
        type: 'improvement',
        description: '一覧の「引用」を押すと、ボタンのすぐ下でページを入力でき、出来上がる引用の形を確かめてからコピーできるように変更（Enter でもコピーできます）'
      },
      {
        type: 'feature',
        description: '「ファイル操作」に最後のバックアップ（JSONエクスポート）の日と、そのあと変更があるかを表示'
      },
      {
        type: 'improvement',
        description: '削除の確認ダイアログをやめ、削除後のお知らせの「元に戻す」で取り消せるように変更'
      },
      {
        type: 'improvement',
        description: 'プレビュー欄を「参考文献一覧の出力」に整理：文献は一覧のチェックで選び、本文中の引用は一覧の「引用」から作る形にまとめました'
      },
      {
        type: 'improvement',
        description: '読み仮名が未登録の行を赤い背景で塗るのをやめ、一覧に「読み仮名が未登録の文献だけ表示」を追加'
      },
      {
        type: 'improvement',
        description: '一覧の編集・複製・削除をアイコンのボタンにして行の高さを抑え、日付が途中で改行されないように変更。出典の表示はページ下部に移動'
      }
    ]
  },
  {
    version: '2.6.0',
    date: '2026-10-14',
    changes: [
      {
        type: 'improvement',
        description: '一覧の「編集」を押すと、その場で編集画面が開くように変更（画面上部のフォームは常に「新しい参考文献を追加」になります）。編集画面の見出しには編集中の文献名が出て、「更新」「キャンセル」は下端に固定されます'
      },
      {
        type: 'improvement',
        description: '「更新」したあとは一覧の同じ位置のまま、更新した行を少しの間だけ枠で示すように変更'
      },
      {
        type: 'feature',
        description: '一覧に「複製」ボタンを追加：文献の内容を追加フォームに入れて、同じ本の別の巻など似た文献をすぐに追加できます（これまでの「編集してキャンセル」で内容を残す方法の代わりです）'
      },
      {
        type: 'fix',
        description: '書きかけの変更があるときは、編集画面を閉じる前・追加フォームを複製で置き換える前に確認するように変更'
      }
    ]
  },
  {
    version: '2.5.0',
    date: '2026-10-14',
    changes: [
      {
        type: 'feature',
        description: '「読み仮名をまとめて登録」を追加：同じ団体名・著者名の読み仮名を、名前ごとに1回入力するだけで、その名前が出てくるすべての文献に登録できます（読み方が食い違っている名前も一覧で分かります）'
      },
      {
        type: 'feature',
        description: '「チェックした文献をまとめて編集」を追加：一覧でチェックした文献の出版社・団体名・発行年などを、変更内容を確かめてからまとめて同じ値にできます'
      },
      {
        type: 'improvement',
        description: 'まとめて登録・編集したあとは、お知らせの「元に戻す」で変更前に戻せるように変更'
      }
    ]
  },
  {
    version: '2.4.0',
    date: '2026-10-14',
    changes: [
      {
        type: 'improvement',
        description: 'テーマ選択を、系統ごとに並んだ配色のカードから、使われる色（背景・ヘッダー・ボタン・見出し）を見比べながら選べる画面に変更'
      },
      {
        type: 'improvement',
        description: '画面の絵文字を、見た目のそろったアイコンに変更'
      },
      {
        type: 'improvement',
        description: 'デザインを整理：ヘッダーを単色にし、色付きのボタンを「追加・検索などの主な操作」と「コピー」だけにして、ほかは白地に枠線のボタンに変更（飾りの影・動き・下線も控えめに）'
      }
    ]
  },
  {
    version: '2.3.0',
    date: '2026-10-14',
    changes: [
      {
        type: 'feature',
        description: '色彩101®「4色の配色パターン」をもとにした117種類の配色テーマを追加し、「テーマの系統」（赤・ピンク系、緑系など）を選んでから、その中の配色を選べるように変更（どの配色も文字やボタンが読みやすい色の組み合わせ（WCAG AA）に調整しています）'
      },
      {
        type: 'fix',
        description: 'スマートフォンなど狭い画面で、バージョン表示の「変更履歴」などが文字の途中で改行される問題を修正'
      }
    ]
  },
  {
    version: '2.2.0',
    date: '2026-10-14',
    changes: [
      {
        type: 'improvement',
        description: 'テーマを8種類（パープル・ピンク・オレンジ・イエロー・グリーン・ブルー・ブラウン・ダーク）に整理し、Tailwind CSS のカラーパレットをもとに、すべての文字やボタンが読みやすい色の組み合わせ（WCAG AA）に変更（以前のテーマを選んでいた場合は近い色のテーマに切り替わります）'
      },
      {
        type: 'improvement',
        description: '追加・更新などのお知らせを画面上部に固定して表示し、エラーは閉じるまで表示し続けるように変更'
      },
      {
        type: 'improvement',
        description: '一覧の操作ボタンに「引用」「文献」「編集」「削除」の文字を追加し、使い方のヒントを折りたためるように変更'
      },
      {
        type: 'improvement',
        description: 'ISBN・論文の検索に失敗したときは、検索欄のすぐ下に理由と次にすることを表示するように変更'
      },
      {
        type: 'improvement',
        description: 'バーコードスキャンで書籍のISBNを読み取ったら、そのまま検索するように変更'
      },
      {
        type: 'improvement',
        description: 'キーボードだけでも、JSONインポート・入力ガイド・変更履歴・論文の検索結果を操作できるようにし、Escキーで各画面を閉じられるように変更'
      },
      {
        type: 'fix',
        description: '2つのタブで開いていると、片方で追加・編集した内容がもう片方の保存で消える問題を修正'
      },
      {
        type: 'fix',
        description: '書誌情報を「フォームに反映」すると、取得できなかった項目で入力済みの著者や巻号が消え、著者なしでも保存できてしまう問題を修正'
      },
      {
        type: 'fix',
        description: '編集中に文献の種類を変えると、前の種類の著者・ページなどがデータに残り、引用に混ざる問題を修正'
      },
      {
        type: 'fix',
        description: 'バーコードスキャンで「スキャンエラー」が出続ける問題、書籍の下段のバーコード（価格コード）を読み取ってしまう問題、種類を変えてもカメラが止まらない問題を修正'
      },
      {
        type: 'fix',
        description: '2025年6月以前に保存した翻訳書の訳者名が表示されない問題を修正'
      },
      {
        type: 'fix',
        description: 'IDのないJSONファイルをインポートできない問題を修正し、取り込まなかった件数をまとめて表示するように変更'
      },
      {
        type: 'fix',
        description: '全角で入力したページ・巻号の数字を半角にそろえてから書式を当てるように修正'
      },
      {
        type: 'fix',
        description: '長いURLや狭い画面でページが横にはみ出す問題、エクスポートしたファイル名の日付が午前0〜9時に前日になる問題を修正'
      },
      {
        type: 'fix',
        description: '選んでいた文献を削除すると引用欄に空の引用が残る問題、「種類で一括選択」を矢印キーで操作すると最初の種類しか選べない問題、空白だけの入力を必須項目の入力済みとして扱う問題を修正'
      }
    ]
  },
  {
    version: '2.1.0',
    date: '2026-10-01',
    changes: [
      {
        type: 'fix',
        description: '最後の1件を削除しても、再読み込みすると復活する問題を修正'
      },
      {
        type: 'fix',
        description: '編集をキャンセルしたフォームから、似た文献を複製して追加できない問題を修正'
      },
      {
        type: 'fix',
        description: '同じJSONファイルを再インポートすると文献が重複する問題を修正し、重複で追加できなかったときも入力内容が消えないように変更'
      },
      {
        type: 'fix',
        description: 'Webサイトの割注で、アルファベットが付かない場合に末尾へ空白が残る問題を修正'
      },
      {
        type: 'fix',
        description: '楽譜・視聴覚資料の割注で著者名と年が表示されない問題を修正（作曲者名・発売年を使用）'
      },
      {
        type: 'fix',
        description: 'CiNiiの論文詳細が取得できない問題、NDLの著者名に生没年が混ざる・同じ著者が二重に出る問題を修正'
      },
      {
        type: 'fix',
        description: 'ダークテーマで一部の見出しや文字が読めない問題を修正'
      },
      {
        type: 'fix',
        description: '国立国会図書館サーチの書影API提供終了（2026年3月31日）に伴い、一覧の書影列を削除'
      },
      {
        type: 'improvement',
        description: 'ISBN・論文タイトル欄でEnterキーを押すと検索するように変更'
      },
      {
        type: 'improvement',
        description: '文献の種類を変えても、書名・出版年など共通する項目の入力内容を引き継ぐように変更'
      },
      {
        type: 'improvement',
        description: 'NDLから著者の読み仮名を取り込み、一覧の検索で団体名・作曲者・原著者も探せるように改善'
      }
    ]
  },
  {
    version: '2.0.0',
    date: '2025-09-03',
    changes: [
      {
        type: 'feature',
        description: 'CiNii / NDL 連携: opensearch JSON の正規化と詳細 (.json) 取得によるメタデータ自動マッピングを追加'
      },
      {
        type: 'feature',
        description: 'MappingModal: 著者抽出の改善（dc:creator 優先、URL-only 除外）、著者選択・編集 UI、前からN文字分割機能を追加'
      },
      {
        type: 'improvement',
        description: 'DOI と NDL リンクを dc:identifier から抽出し、リンク欄は NDL を優先、DOI は別フィールドで保持・表示するように変更'
      },
      {
        type: 'improvement',
        description: '取得メタデータの安全なマージ処理を導入（空の値で既存値を上書きしない）およびデバッグログの追加'
      }
    ]
  },
  {
    version: '1.5.3',
    date: '2025-08-18',
    changes: [
      {
        type: 'feature',
        description: '色のテーマを追加'
      }
    ]
  },
   {
    version: '1.5.2',
    date: '2025-08-06',
    changes: [
      {
        type: 'improvement',
        description: '引用ボタンを押した時に不要な情報が聞かれる問題を改善'
      }
    ]
  },
      {
    version: '1.5.1',
    date: '2025-08-06',
    changes: [
      {
        type: 'fix',
        description: 'webページを参考文献として使用するときの書式を修正'
      }
    ]
  },
    {
    version: '1.5.0',
    date: '2025-08-06',
    changes: [
      {
        type: 'feature',
        description: 'webページを参考文献として使用するときの書式を追加'
      }
    ]
  },
  {
    version: '1.4.0',
    date: '2025-06-28',
    changes: [
      {
        type: 'feature',
        description: '同一著者・同一年の文献に対してa,b,cを自動付与する機能を実装'
      },
      {
        type: 'feature',
        description: '参考文献一覧と本文中の引用で同一著者・同一年の文献を適切に区別表示'
      },
      {
        type: 'improvement',
        description: 'アルファベットサフィックス（a,b,c）は文献の登録順（createdAtの古い順）で付与'
      },
      {
        type: 'improvement',
        description: '全ての文献種別（日本語書籍、英語書籍、論文、翻訳書、団体出版本など）でアルファベットサフィックスに対応'
      },
      {
        type: 'improvement',
        description: 'PreviewSection、ReferenceList、ReferenceTableの全てで統一されたa,b,c表示'
      }
    ]
  },
  {
    version: '1.3.5',
    date: '2025-06-18',
    changes: [
      {
        type: 'fix',
        description: '参考文献一覧の改行を一部削除し、空白行を削除して表示およびコピー時の見た目を改善'
      }
    ]
  },
  {
    version: '1.3.4.1',
    date: '2025-06-18',
    changes: [
      {
        type: 'fix',
        description: '本文中の引用注で複数著者の表記基準を修正：「3名未満」→「3名以下」、「3名以上」→「4名以上」'
      }
    ]
  },
  {
    version: '1.3.4',
    date: '2025-06-18',
    changes: [
      {
        type: 'fix',
        description: '翻訳書の参考文献一覧表「著者」列で原語表記の著者名を表示するように修正'
      },
      {
        type: 'fix',
        description: '翻訳書の参考文献一覧表「出版年」列で「原著出版年(翻訳書出版年)」形式を表示するように修正'
      },
      {
        type: 'improvement',
        description: '翻訳書の表示で学術的な標準形式により準拠した表記に改善'
      },
      {
        type: 'improvement',
        description: 'ReferenceTableとPreviewSectionの両方で翻訳書の統一された表示形式を適用'
      }
    ]
  },
  {
    version: '1.3.3',
    date: '2025-06-18',
    changes: [
      {
        type: 'fix',
        description: '本文中の引用注で複数著者の表記基準を修正：「3名まで」→「3名未満」、「4名以上」→「3名以上」'
      },
      {
        type: 'improvement',
        description: '複数著者の引用形式を正確に実装：3名未満は全員表記、3名以上は筆頭著者＋「ほか」'
      },
      {
        type: 'improvement',
        description: '参考文献書方.mdとFormatGuideModalの引用例に複数著者の具体例を追加'
      },
      {
        type: 'fix',
        description: 'formatters.jsの著者フォーマット処理を修正し、引用と参考文献一覧で統一された基準を適用'
      }
    ]
  },
  {
    version: '1.3.2',
    date: '2025-06-17',
    changes: [
      {
        type: 'fix',
        description: '翻訳書フォームで重複した入力欄が表示される問題を修正'
      },
      {
        type: 'improvement',
        description: '翻訳書の訳者入力を他の著者フィールドと同様に姓名・読み仮名で分離して入力する形式に変更'
      },
      {
        type: 'improvement',
        description: '翻訳書の訳者も複数人対応で、追加・削除ボタンによる管理が可能に'
      }
    ]
  },
  {
    version: '1.3.1',
    date: '2025-06-17',
    changes: [
      {
        type: 'fix',
        description: '翻訳書の原著者フィールドを日本語表記と原語表記に分離'
      },
      {
        type: 'fix',
        description: '翻訳書の訳者名を文字列形式に変更（複数訳者は「・」で区切り）'
      },
      {
        type: 'improvement',
        description: '翻訳書の参考文献表記で原著者を日本語と原語の両方で表示'
      },
      {
        type: 'improvement',
        description: '学術的な翻訳書の標準的な書式により準拠した形式に改善'
      }
    ]
  },
  {
    version: '1.3.0',
    date: '2025-06-17',
    changes: [
      {
        type: 'feature',
        description: '翻訳書で複数の原著者を設定できる機能を追加'
      },
      {
        type: 'feature',
        description: '翻訳書で複数の訳者を設定できる機能を追加'
      },
      {
        type: 'improvement',
        description: '翻訳書の著者・訳者フィールドを他の文献種別と同様の複数人対応形式に統一'
      },
      {
        type: 'improvement',
        description: '翻訳書の参考文献一覧表示で複数著者・訳者の適切な表記に対応'
      },
      {
        type: 'improvement',
        description: '既存の翻訳書データを新形式に自動変換する後方互換性機能を追加'
      }
    ]
  },
  {
    version: '1.2.2',
    date: '2025-06-17',
    changes: [
      {
        type: 'feature',
        description: 'スタイルを改善し、多様な配色を選択できるように変更'
      }
    ]
  },
  {
    version: '1.2.1',
    date: '2025-06-17',
    changes: [
      {
        type: 'fix',
        description: '団体出版本（教科書・指導要領など)を選択したときに、追加ボタンが押せなくなる問題を修正'
      }
    ]
  },
  {
    version: '1.2.0',
    date: '2025-06-17',
    changes: [
      {
        type: 'feature',
        description: '団体出版本（教科書・指導要領など）の文献種別を追加'
      },
      {
        type: 'feature',
        description: '団体出版本の書式：「執筆団体『書籍名』、出版年。」に対応'
      },
      {
        type: 'improvement',
        description: '団体出版本の引用形式で団体名を著者名として使用'
      },
      {
        type: 'improvement',
        description: '参考文献書方.mdに団体出版本の書き方を追記'
      }
    ]
  },
  {
    version: '1.1.0',
    date: '2025-06-17',
    changes: [
      {
        type: 'fix',
        description: '引用形式の修正：著者の姓と発行年の間に全角スペースを使用するように変更'
      },
      {
        type: 'fix',
        description: '引用形式の修正：年とページの間のコロン後の半角スペースを削除'
      },
      {
        type: 'feature',
        description: 'バージョン情報とアップデート履歴の表示機能を追加'
      },
      {
        type: 'improvement',
        description: 'ヘッダーデザインの改善とバージョンバッジの追加'
      }
    ]
  },
  {
    version: '1.0.0',
    date: '2025-06-16',
    changes: [
      {
        type: 'feature',
        description: '参考文献管理の基本機能を実装'
      },
      {
        type: 'feature',
        description: '12種類の文献種別に対応（日本語書籍、英語書籍、論文、翻訳書など）'
      },
      {
        type: 'feature',
        description: '本文中の引用（割注）形式の自動生成'
      },
      {
        type: 'feature',
        description: '参考文献一覧の自動生成とソート機能'
      },
      {
        type: 'feature',
        description: 'JSONファイルでのデータエクスポート・インポート機能'
      },
      {
        type: 'feature',
        description: 'ダークテーマ・ライトテーマの切り替え機能'
      },
      {
        type: 'feature',
        description: '参考文献の書き方ガイドの内蔵'
      }
    ]
  }
];

// 変更タイプのラベル
export const CHANGE_TYPE_LABELS = {
  feature: '新機能',
  fix: '修正',
  improvement: '改善',
  security: 'セキュリティ',
  breaking: '破壊的変更'
};

