import React, { useId } from 'react';
import { X } from 'lucide-react';
import useDialog from '../hooks/useDialog';

const STORAGE_KEY = 'reference-app-data';

// 画面の表示中に想定外のエラーが起きても真っ白にせず、データが無事なことと、次にできることを伝える
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  // 画面が壊れていてもデータだけは持ち出せるよう、保存されている内容をそのままファイルにする
  downloadSavedData = () => {
    let savedData = '';
    try {
      savedData = localStorage.getItem(STORAGE_KEY) || '[]';
    } catch (error) {
      savedData = '[]';
    }
    const url = URL.createObjectURL(new Blob([savedData], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'references_backup.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main className="app error-screen" role="alert">
        <h1>画面を表示できませんでした</h1>
        <p>登録した文献はブラウザに保存されたままです。次の順にお試しください。</p>
        <ol>
          <li>「データをファイルに保存」で、今のデータを手元に残す</li>
          <li>「再読み込み」でページを開き直す</li>
          <li>直前にJSONを読み込んでいた場合は、別のファイル（以前に「ファイルに保存」したもの）を読み込む</li>
        </ol>
        <div className="button-group">
          <button type="button" className="btn btn-primary" onClick={this.downloadSavedData}>データをファイルに保存</button>
          <button type="button" className="btn btn-secondary" onClick={() => window.location.reload()}>再読み込み</button>
        </div>
      </main>
    );
  }
}

// 開いた画面（入力画面など）が表示できなかったときに、その画面の代わりに出す。
// 背後の一覧とデータは無事なので、閉じればそのまま作業を続けられる
const DialogErrorFallback = ({ label, onRetry, onClose }) => {
  const dialogRef = useDialog(true, onClose);
  const id = useId();
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal-content local-error-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id={`${id}-title`} tabIndex={-1} data-autofocus>{label}を表示できませんでした</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="閉じる"><X size={20} /></button>
        </div>
        <div className="modal-body">
          <p id={`${id}-text`}>登録済みの文献はそのまま残っています。</p>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>閉じる</button>
          <button type="button" className="btn btn-primary" onClick={onRetry}>もう一度表示</button>
        </div>
      </div>
    </div>
  );
};

/**
 * 画面の一部（開いた画面・出力欄など）で起きた表示のエラーを、その場で受け止める。
 * アプリ全体を止めず、ほかの部分とデータはそのまま使えるようにする。
 * label：何が表示できなかったか（「入力画面」など）
 * onClose：開いた画面のときに渡す。渡すと、代わりの画面に「閉じる」を出す
 * resetKeys：どれかが変わったらもう一度表示を試す（出力欄で、チェックや文献が変わったときなど）
 */
export class LocalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps) {
    const prevKeys = prevProps.resetKeys || [];
    const keys = this.props.resetKeys || [];
    const keysChanged = prevKeys.length !== keys.length || keys.some((key, index) => key !== prevKeys[index]);
    if (this.state.hasError && keysChanged) this.setState({ hasError: false });
  }

  retry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    const { label, onClose } = this.props;
    if (onClose) return <DialogErrorFallback label={label} onRetry={this.retry} onClose={onClose} />;
    return (
      // 一覧を操作している最中に出ることもあるため、フォーカスは移さず読み上げだけで知らせる
      <div className="local-error" role="alert">
        <p><strong>{label}を表示できませんでした。</strong>登録済みの文献はそのまま残っています。</p>
        <button type="button" className="btn btn-secondary btn-small" onClick={this.retry}>もう一度表示</button>
      </div>
    );
  }
}

export default ErrorBoundary;
