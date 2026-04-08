import React, { useState } from 'react';
import type { DocumentOptions } from '../types';

interface Props {
  fileName: string;
  onConfirm: (options: DocumentOptions) => void;
}

export function DocumentOptionsDialog({ fileName, onConfirm }: Props) {
  const [hasCoverPage,    setHasCoverPage]    = useState(true);
  const [hasCopyrightPage, setHasCopyrightPage] = useState(true);

  return (
    <div className="dialog-overlay">
      <div className="dialog">
        <div className="dialog-header">
          <h2>Document Structure</h2>
          <p className="dialog-subtitle">
            Before analyzing <strong title={fileName}>{fileName.length > 48 ? fileName.slice(0, 45) + '…' : fileName}</strong>,
            please confirm the front-matter structure so the checker can correctly interpret
            page numbering and skip special pages.
          </p>
        </div>

        {/* Question 1 */}
        <div className="dialog-question">
          <div className="dialog-q-label">
            Does your thesis include a <strong>cover page</strong> as the very first page?
          </div>
          <div className="dialog-hint">
            The cover page contains the title in ALL CAPS, your name, "The Graduate College",
            the university name, and graduation date — it has <em>no visible page number</em>.
          </div>
          <div className="dialog-choices">
            <button
              className={`dialog-choice${hasCoverPage ? ' dialog-choice--selected' : ''}`}
              onClick={() => setHasCoverPage(true)}
            >
              <span className="dialog-choice-icon">{hasCoverPage ? '●' : '○'}</span>
              Yes
            </button>
            <button
              className={`dialog-choice${!hasCoverPage ? ' dialog-choice--selected' : ''}`}
              onClick={() => setHasCoverPage(false)}
            >
              <span className="dialog-choice-icon">{!hasCoverPage ? '●' : '○'}</span>
              No
            </button>
          </div>
        </div>

        {/* Question 2 */}
        <div className="dialog-question">
          <div className="dialog-q-label">
            Does your thesis include a <strong>copyright page</strong> as the second page?
          </div>
          <div className="dialog-hint">
            The copyright page is counted as page&nbsp;"ii" but has <em>no visible page number</em>.
            It typically contains just the copyright symbol, year, and your name.
          </div>
          <div className="dialog-choices">
            <button
              className={`dialog-choice${hasCopyrightPage ? ' dialog-choice--selected' : ''}`}
              onClick={() => setHasCopyrightPage(true)}
            >
              <span className="dialog-choice-icon">{hasCopyrightPage ? '●' : '○'}</span>
              Yes
            </button>
            <button
              className={`dialog-choice${!hasCopyrightPage ? ' dialog-choice--selected' : ''}`}
              onClick={() => setHasCopyrightPage(false)}
            >
              <span className="dialog-choice-icon">{!hasCopyrightPage ? '●' : '○'}</span>
              No
            </button>
          </div>
        </div>

        <div className="dialog-footer">
          <button
            className="dialog-confirm-btn"
            onClick={() => onConfirm({ hasCoverPage, hasCopyrightPage })}
          >
            Analyze Document →
          </button>
        </div>
      </div>
    </div>
  );
}
