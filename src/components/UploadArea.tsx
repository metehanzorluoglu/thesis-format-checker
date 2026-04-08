import React, { useCallback, useRef, useState } from 'react';

interface Props {
  file: File | null;
  onFile: (file: File) => void;
  onAnalyze: () => void;
  analyzing: boolean;
  progress: number;
  isDemo: boolean;
}

export function UploadArea({ file, onFile, onAnalyze, analyzing, progress, isDemo }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const dropped = e.dataTransfer.files[0];
      if (dropped && dropped.type === 'application/pdf') {
        onFile(dropped);
      }
    },
    [onFile]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onFile(f);
    e.target.value = '';
  };

  return (
    <div style={{ padding: '0' }}>
      {/* Drop zone */}
      <div
        className={`upload-area ${dragOver ? 'drag-over' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleChange}
        />
        <div className="upload-icon">📂</div>
        <div className="upload-title">
          {file ? 'Change PDF' : 'Drop PDF here or click to browse'}
        </div>
        <div className="upload-subtitle">PDF files only · Max ~50 MB</div>

        {file && (
          <div
            className="upload-file-info"
            onClick={(e) => e.stopPropagation()}
          >
            📄 {file.name}
            <span style={{ marginLeft: 'auto', opacity: 0.7 }}>
              {(file.size / 1024 / 1024).toFixed(1)} MB
            </span>
          </div>
        )}
      </div>

      {/* Analyze button */}
      {file && (
        <button
          className="analyze-btn"
          onClick={onAnalyze}
          disabled={analyzing}
        >
          {analyzing ? '⏳ Analyzing…' : '🔍 Analyze Format'}
        </button>
      )}

      {/* Progress */}
      {analyzing && (
        <>
          <div className="progress-bar-wrap">
            <div
              className="progress-bar-fill"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <div className="progress-label">
            Parsing pages… {Math.round(progress * 100)}%
          </div>
        </>
      )}

      {/* Demo notice */}
      {isDemo && !file && (
        <div className="demo-banner">
          ℹ️ <strong>Demo mode:</strong> Showing sample results for a fictional thesis.
          Upload a real PDF to analyze it.
        </div>
      )}
    </div>
  );
}
