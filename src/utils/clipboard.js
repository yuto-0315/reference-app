// 文字をクリップボードにコピーする。
// navigator.clipboard は http で開いたページや古いブラウザ、一部のアプリ内ブラウザにはなく、
// 呼んだ瞬間に例外になったり、権限がなくて失敗したりする。そのときは昔からある方法（選択してコピー）を試す

// 隠した入力欄に文字を入れて選択し、ブラウザのコピーを実行する
const copyWithSelection = (text) => {
  if (typeof document === 'undefined' || !document.body) return false;
  const previousFocus = document.activeElement;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  // スマートフォンでキーボードが開いたり、画面が拡大されたりしないよう、読み取り専用で画面の外に置く
  textarea.setAttribute('readonly', '');
  textarea.setAttribute('aria-hidden', 'true');
  textarea.style.position = 'fixed';
  textarea.style.top = '0';
  textarea.style.left = '-9999px';
  textarea.style.fontSize = '16px';
  document.body.appendChild(textarea);
  let copied = false;
  try {
    textarea.focus({ preventScroll: true });
    textarea.select();
    // iOS の Safari は select() だけでは選択されない
    textarea.setSelectionRange(0, text.length);
    copied = typeof document.execCommand === 'function' && document.execCommand('copy');
  } catch (error) {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
    // 操作していた場所（開いている画面のボタンなど）へフォーカスを戻す
    if (previousFocus && previousFocus.isConnected && typeof previousFocus.focus === 'function') {
      previousFocus.focus({ preventScroll: true });
    }
  }
  return Boolean(copied);
};

/**
 * @param {string} text - コピーする文字
 * @returns {Promise<boolean>} コピーできたか。どちらの方法でもできなければ false（例外は投げない）
 */
export const copyText = async (text) => {
  const value = String(text ?? '');
  try {
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (clipboard && typeof clipboard.writeText === 'function') {
      await clipboard.writeText(value);
      return true;
    }
  } catch (error) {
    // 権限がない・ページが前面にないなどで断られたときは、次の方法を試す
  }
  return copyWithSelection(value);
};
