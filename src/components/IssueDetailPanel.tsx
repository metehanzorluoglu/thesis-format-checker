import React from 'react';
import type { CheckResult, CheckStatus } from '../types';

interface Props {
  check: CheckResult;
  onClose: () => void;
  onJumpToPage: (page: number) => void;
}

const STATUS_LABEL: Record<CheckStatus, string> = {
  passed:  'Passed',
  failed:  'Failed',
  warning: 'Warning',
  manual:  'Needs Manual Review',
};

const STATUS_BADGE_CLASS: Record<CheckStatus, string> = {
  passed:  'badge-pass',
  failed:  'badge-fail',
  warning: 'badge-warn',
  manual:  'badge-manual',
};

export function IssueDetailPanel({ check, onClose, onJumpToPage }: Props) {
  const firstPage = check.pages[0];

  return (
    <div className="issue-panel">
      {/* Header */}
      <div className="issue-panel-header">
        <span
          className={`badge ${STATUS_BADGE_CLASS[check.status]}`}
          style={{ fontSize: '.7rem', padding: '.2rem .5rem' }}
        >
          {STATUS_LABEL[check.status]}
        </span>
        <span className="issue-panel-title">{check.ruleName}</span>

        {firstPage && (
          <button
            className="jump-btn"
            onClick={() => onJumpToPage(firstPage)}
            title={`Jump to page ${firstPage}`}
          >
            → Page {firstPage}
          </button>
        )}

        <button className="issue-close-btn" onClick={onClose} title="Close">
          ✕
        </button>
      </div>

      {/* Body */}
      <div className="issue-body">
        {/* Explanation */}
        <div className="issue-full-width">
          <div className="issue-field-label">Explanation</div>
          <div className="issue-field-value">{check.explanation}</div>
        </div>

        {/* Rule text */}
        {check.ruleText && (
          <div className="issue-full-width">
            <div className="issue-field-label">UNLV Rule</div>
            <div className="issue-rule-text">{check.ruleText}</div>
          </div>
        )}

        {/* Suggestion */}
        {check.suggestion && (
          <div className="issue-full-width">
            <div className="issue-field-label">💡 How to Fix</div>
            <div className="issue-suggestion">{check.suggestion}</div>
          </div>
        )}

        {/* Meta row */}
        <div>
          <div className="issue-field-label">Section</div>
          <div className="issue-field-value" style={{ textTransform: 'capitalize' }}>
            {check.section.replace(/-/g, ' ')}
          </div>
        </div>

        <div>
          <div className="issue-field-label">Pages Affected</div>
          <div className="issue-field-value">
            {check.pages.length > 0
              ? check.pages.slice(0, 8).join(', ') + (check.pages.length > 8 ? '…' : '')
              : '—'}
          </div>
        </div>

        {/* Confidence */}
        {check.confidence > 0 && (
          <div className="issue-full-width">
            <div className="issue-field-label">Confidence</div>
            <div className="confidence-bar">
              <div className="confidence-track">
                <div
                  className="confidence-fill"
                  style={{ width: `${Math.round(check.confidence * 100)}%` }}
                />
              </div>
              <span style={{ fontSize: '.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                {Math.round(check.confidence * 100)}%
              </span>
            </div>
          </div>
        )}

        {check.status === 'manual' && (
          <div className="issue-full-width">
            <div
              style={{
                fontSize: '.72rem',
                color: 'var(--manual-text)',
                background: 'var(--manual-bg)',
                padding: '.4rem .6rem',
                borderRadius: '4px',
              }}
            >
              ℹ️ This rule cannot be reliably verified by automated analysis.
              Please review this item manually before submitting.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
