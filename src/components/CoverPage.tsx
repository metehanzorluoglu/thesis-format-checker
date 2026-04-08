import React from 'react';

interface Props {
  onEnter: () => void;
}

export function CoverPage({ onEnter }: Props) {
  return (
    <div className="cover-page">
      {/* UNLV-style header bar */}
      <div className="cover-header">
        <div className="cover-header-inner">
          <div className="cover-logo-mark" aria-hidden="true">
            <span className="cover-logo-unlv">UNLV</span>
          </div>
          <div className="cover-header-text">
            <span className="cover-header-school">University of Nevada, Las Vegas</span>
            <span className="cover-header-dept">Graduate College · Thesis &amp; Dissertation Format Checker</span>
          </div>
        </div>
      </div>

      {/* Hero */}
      <div className="cover-hero">
        <div className="cover-hero-inner">
          <h1 className="cover-title">
            UNLV Thesis<br />
            <span className="cover-title-accent">Format Checker</span>
          </h1>

          <p className="cover-subtitle">
            Automated preliminary format review based on the official
            UNLV Graduate College formatting checklist.
          </p>

          {/* Disclaimer callout */}
          <div className="cover-disclaimer">
            <span className="cover-disclaimer-icon">⚠️</span>
            <p>
              This tool provides an <strong>automated preliminary format review</strong> based on
              the{' '}
              <a
                href="https://www.unlv.edu/sites/default/files/media/document/2022-09/Graduate-ThesisandDissertationFormatReviewChecklist.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="cover-link"
              >
                UNLV formatting checklist
              </a>
              .{' '}
              <strong>Final approval depends on official manual review.</strong>
            </p>
          </div>

          {/* Feature pills */}
          <div className="cover-features">
            <div className="cover-feature">
              <span className="cover-feature-icon">🔒</span>
              <div>
                <strong>Fully Private</strong>
                <p>Your thesis is never uploaded or saved. All processing happens locally in your browser.</p>
              </div>
            </div>
            <div className="cover-feature">
              <span className="cover-feature-icon">📋</span>
              <div>
                <strong>Checklist-Driven</strong>
                <p>Rules map directly to the official UNLV Graduate Thesis &amp; Dissertation Format Review Checklist.</p>
              </div>
            </div>
            <div className="cover-feature">
              <span className="cover-feature-icon">🔓</span>
              <div>
                <strong>Open Source</strong>
                <p>The source code is fully open. No accounts, no tracking, no data collection.</p>
              </div>
            </div>
          </div>

          <button className="cover-enter-btn" onClick={onEnter}>
            Start Checking My Thesis →
          </button>
        </div>
      </div>

      {/* Footer */}
      <div className="cover-footer">
        <p>
          Built by{' '}
          <strong>Metehan Zorluoglu</strong>
          {' '}·{' '}
          Department of Electrical and Computer Engineering, UNLV
        </p>
        <p className="cover-footer-note">
          Reference:{' '}
          <a
            href="https://www.unlv.edu/sites/default/files/media/document/2022-09/Graduate-ThesisandDissertationFormatReviewChecklist.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="cover-link"
          >
            UNLV Graduate Thesis and Dissertation Format Review Checklist (2022)
          </a>
        </p>
      </div>
    </div>
  );
}
