import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { ThemeProvider } from './contexts/ThemeContext';
import './styles.css';

const root = ReactDOM.createRoot(document.getElementById('root'));
// テーマの読み込み（保存された値が壊れている場合など）で落ちても真っ白にならないよう、いちばん外側で受け止める
root.render(
    <ErrorBoundary>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </ErrorBoundary>
);
