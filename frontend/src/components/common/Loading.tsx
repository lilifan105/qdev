import React from 'react';
import './Loading.css';

function Loading() {
  return (
    <div className="loading">
      <div className="loading-spinner"></div>
      <p>読み込み中...</p>
    </div>
  );
}

export default Loading;
