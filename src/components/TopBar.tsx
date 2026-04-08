import React from 'react';
import type { AnalysisResult } from '../types';
import { exportPDF } from '../utils/reportExporter';

interface Props {
  result: AnalysisResult | null;
  onUploadClick: () => void;
  analyzing: boolean;
}

function scoreColor(score: number): string {
  if (score >= 80) return '#4ade80';
  if (score >= 60) return '#fbbf24';
  return '#f87171';
}

export function TopBar({ result, onUploadClick, analyzing }: Props) {
  return (
    <header className="topbar">
      <div className="topbar-logo">
        <div className="topbar-logo-icon">📋</div>
        <div>
          <div className="topbar-title">UNLV Thesis Format Checker</div>
          <div className="topbar-subtitle">Graduate College Formatting Review</div>
        </div>
      </div>

      <div className="topbar-spacer" />

      {/* Score chip */}
      {result && (
        <div className="topbar-score">
          <span>Score:</span>
          <span className="topbar-score-num" style={{ color: scoreColor(result.score) }}>
            {result.score}
          </span>
          <span style={{ opacity: 0.6 }}>/100</span>
        </div>
      )}

      {/* Upload */}
      <button
        className="topbar-btn topbar-btn-primary"
        onClick={onUploadClick}
        disabled={analyzing}
        title="Upload a PDF to analyze"
      >
        📁 Upload PDF
      </button>

      {/* Export PDF report */}
      {result && (
        <button
          className="topbar-btn topbar-btn-ghost"
          onClick={() => exportPDF(result)}
          title="Export format check report as PDF"
        >
          📄 Export PDF Report
        </button>
      )}
    </header>
  );
}
