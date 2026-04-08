import React, { useState } from 'react';
import type { AnalysisResult, CheckResult, CheckStatus, SectionResult } from '../types';

interface Props {
  result: AnalysisResult;
  selectedCheck: CheckResult | null;
  onSelectCheck: (check: CheckResult) => void;
}

const STATUS_ICON: Record<CheckStatus, string> = {
  passed:  '✓',
  failed:  '✗',
  warning: '!',
  manual:  '?',
};

const STATUS_CLASS: Record<CheckStatus, string> = {
  passed:  'icon-passed',
  failed:  'icon-failed',
  warning: 'icon-warning',
  manual:  'icon-manual',
};

function ScoreRing({ score }: { score: number }) {
  const r = 22;
  const circ = 2 * Math.PI * r;
  const filled = (score / 100) * circ;

  const color = score >= 80 ? '#22c55e' : score >= 60 ? '#f59e0b' : '#ef4444';

  return (
    <div className="score-ring">
      <svg width="56" height="56" viewBox="0 0 56 56">
        <circle cx="28" cy="28" r={r} fill="none" stroke="#e5e7eb" strokeWidth="5" />
        <circle
          cx="28" cy="28" r={r}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeDasharray={`${filled} ${circ}`}
          strokeLinecap="round"
        />
      </svg>
      <div className="score-ring-num">{score}</div>
    </div>
  );
}

function SectionRow({ section, selectedId, onSelect, defaultOpen }: {
  section: SectionResult;
  selectedId: string | null;
  onSelect: (c: CheckResult) => void;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="section-item">
      <div className="section-header" onClick={() => setOpen((o) => !o)}>
        <span className={`section-chevron ${open ? 'open' : ''}`}>▶</span>
        <span className="section-name">{section.label}</span>
        <div className="section-badges">
          {section.failCount > 0 && <span className="badge badge-fail">{section.failCount}</span>}
          {section.warningCount > 0 && <span className="badge badge-warn">{section.warningCount}</span>}
          {section.passCount > 0 && <span className="badge badge-pass">{section.passCount}</span>}
          {section.manualCount > 0 && <span className="badge badge-manual">{section.manualCount}</span>}
        </div>
      </div>

      {open && (
        <div className="checks-list">
          {section.checks.map((check) => (
            <div
              key={check.id}
              className={`check-item ${selectedId === check.id ? 'selected' : ''}`}
              onClick={() => onSelect(check)}
            >
              <div className={`check-status-icon ${STATUS_CLASS[check.status]}`}>
                {STATUS_ICON[check.status]}
              </div>
              <div className="check-text">
                <div className="check-name">{check.ruleName}</div>
                {check.pages.length > 0 && (
                  <div className="check-page">
                    Page{check.pages.length > 1 ? 's' : ''} {check.pages.slice(0, 3).join(', ')}
                    {check.pages.length > 3 ? '…' : ''}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ChecklistPanel({ result, selectedCheck, onSelectCheck }: Props) {
  const { allChecks } = result;
  const passed  = allChecks.filter((c) => c.status === 'passed').length;
  const failed  = allChecks.filter((c) => c.status === 'failed').length;
  const warning = allChecks.filter((c) => c.status === 'warning').length;
  const manual  = allChecks.filter((c) => c.status === 'manual').length;

  // Open sections with failures by default
  const hasIssue = (s: SectionResult) => s.failCount > 0 || s.warningCount > 0;

  return (
    <div className="sidebar-scroll">
      {/* Score widget */}
      <div className="score-widget">
        <ScoreRing score={result.score} />
        <div className="score-stats">
          <div className="score-stat">
            <div className="score-stat-dot" style={{ background: '#22c55e' }} />
            <span>{passed} Passed</span>
          </div>
          <div className="score-stat">
            <div className="score-stat-dot" style={{ background: '#ef4444' }} />
            <span>{failed} Failed</span>
          </div>
          <div className="score-stat">
            <div className="score-stat-dot" style={{ background: '#f59e0b' }} />
            <span>{warning} Warning</span>
          </div>
          <div className="score-stat">
            <div className="score-stat-dot" style={{ background: '#3b82f6' }} />
            <span>{manual} Manual</span>
          </div>
        </div>
      </div>

      {/* Section list */}
      <div className="section-list">
        {result.sections.map((section) => (
          <SectionRow
            key={section.id}
            section={section}
            selectedId={selectedCheck?.id ?? null}
            onSelect={onSelectCheck}
            defaultOpen={hasIssue(section)}
          />
        ))}
      </div>
    </div>
  );
}
