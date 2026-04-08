/**
 * reportExporter.ts – Export the analysis results as a print-to-PDF report.
 *
 * Opens a styled HTML report in a new browser window and triggers window.print()
 * so the user can save it as PDF via the browser's native "Save as PDF" dialog.
 * No external PDF library required.
 */

import type { AnalysisResult, CheckResult } from '../types';

// ── PDF Report (print-to-PDF via browser) ─────────────────────────────────────

export function exportPDF(result: AnalysisResult): void {
  const passed  = result.allChecks.filter((c) => c.status === 'passed').length;
  const failed  = result.allChecks.filter((c) => c.status === 'failed').length;
  const warning = result.allChecks.filter((c) => c.status === 'warning').length;
  const manual  = result.allChecks.filter((c) => c.status === 'manual').length;

  const sectionsHTML = result.sections
    .map((sec) => {
      const checksHTML = sec.checks.map(renderCheckRow).join('');
      return `
      <div class="section">
        <h2>
          ${escapeHtml(sec.label)}
          <span class="badges">
            ${sec.passCount  > 0 ? `<span class="badge pass">${sec.passCount} Passed</span>`   : ''}
            ${sec.failCount  > 0 ? `<span class="badge fail">${sec.failCount} Failed</span>`   : ''}
            ${sec.warningCount > 0 ? `<span class="badge warn">${sec.warningCount} Warning</span>` : ''}
            ${sec.manualCount > 0 ? `<span class="badge manual">${sec.manualCount} Manual</span>` : ''}
          </span>
        </h2>
        <table>
          <thead>
            <tr>
              <th style="width:22%">Rule</th>
              <th style="width:10%">Status</th>
              <th style="width:8%">Page(s)</th>
              <th style="width:30%">Explanation</th>
              <th style="width:30%">How to Fix</th>
            </tr>
          </thead>
          <tbody>${checksHTML}</tbody>
        </table>
      </div>`;
    })
    .join('');

  const scoreCol = scoreColor(result.score);
  const date     = new Date(result.timestamp).toLocaleString();

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>UNLV Format Check Report – ${escapeHtml(result.fileName)}</title>
  <style>
    /* ── Base ── */
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Times New Roman', Times, serif;
      font-size: 10.5pt;
      color: #1a1a1a;
      background: #fff;
      padding: 1.5cm 2cm;
      max-width: 900px;
      margin: 0 auto;
    }

    /* ── Header ── */
    .report-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      border-bottom: 3px solid #B0022E;
      padding-bottom: .6rem;
      margin-bottom: 1rem;
    }
    .report-header-left h1 {
      font-size: 17pt;
      color: #B0022E;
      line-height: 1.2;
    }
    .report-header-left p {
      font-size: 8.5pt;
      color: #666;
      margin-top: .15rem;
    }
    .report-score-circle {
      width: 72px;
      height: 72px;
      border-radius: 50%;
      border: 5px solid ${scoreCol};
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .report-score-num {
      font-size: 18pt;
      font-weight: 800;
      color: ${scoreCol};
      line-height: 1;
    }
    .report-score-label {
      font-size: 6pt;
      color: #888;
      letter-spacing: .05em;
    }

    /* ── Meta row ── */
    .meta {
      font-size: 8.5pt;
      color: #444;
      margin-bottom: .6rem;
      display: flex;
      gap: 1.5rem;
      flex-wrap: wrap;
    }
    .meta strong { color: #1a1a1a; }

    /* ── Summary cards ── */
    .summary {
      display: flex;
      gap: .6rem;
      margin-bottom: 1rem;
    }
    .summary-card {
      flex: 1;
      border-radius: 6px;
      padding: .5rem .75rem;
      text-align: center;
    }
    .summary-card .num { font-size: 16pt; font-weight: 800; line-height: 1; }
    .summary-card .lbl { font-size: 7.5pt; margin-top: .15rem; }
    .summary-card.pass   { background: #dcfce7; color: #15803d; }
    .summary-card.fail   { background: #fee2e2; color: #b91c1c; }
    .summary-card.warn   { background: #fef9c3; color: #92400e; }
    .summary-card.manual { background: #dbeafe; color: #1d4ed8; }

    /* ── Disclaimer ── */
    .disclaimer {
      background: #fff8e1;
      border: 1px solid #f5c842;
      border-left: 4px solid #f5c842;
      border-radius: 5px;
      padding: .55rem .8rem;
      font-size: 8pt;
      color: #5a4000;
      margin-bottom: 1.2rem;
      line-height: 1.5;
    }

    /* ── Section headings ── */
    .section { margin-bottom: 1.6rem; page-break-inside: avoid; }
    h2 {
      font-size: 11pt;
      color: #333;
      display: flex;
      align-items: center;
      gap: .4rem;
      flex-wrap: wrap;
      margin-bottom: .4rem;
      border-bottom: 1px solid #e5e5e5;
      padding-bottom: .3rem;
    }

    /* ── Badges ── */
    .badges { display: flex; gap: .25rem; flex-wrap: wrap; }
    .badge {
      padding: .1rem .45rem;
      border-radius: 20px;
      font-size: 7pt;
      font-weight: 700;
    }
    .badge.pass   { background: #dcfce7; color: #15803d; }
    .badge.fail   { background: #fee2e2; color: #b91c1c; }
    .badge.warn   { background: #fef9c3; color: #92400e; }
    .badge.manual { background: #dbeafe; color: #1d4ed8; }

    /* ── Table ── */
    table { width: 100%; border-collapse: collapse; font-size: 8.5pt; }
    th, td {
      text-align: left;
      padding: .35rem .55rem;
      border: 1px solid #ddd;
      vertical-align: top;
    }
    th { background: #f7f7f7; font-weight: 700; }
    tr:nth-child(even) td { background: #fafafa; }
    .status-passed  { color: #15803d; font-weight: 700; }
    .status-failed  { color: #b91c1c; font-weight: 700; }
    .status-warning { color: #92400e; font-weight: 700; }
    .status-manual  { color: #1d4ed8; font-weight: 700; }

    /* ── Footer ── */
    .report-footer {
      margin-top: 2rem;
      padding-top: .75rem;
      border-top: 1px solid #ddd;
      font-size: 7.5pt;
      color: #888;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: .25rem;
    }
    .report-footer a { color: #B0022E; }

    /* ── Print ── */
    @media print {
      body { padding: 0; }
      .no-print { display: none !important; }
      .section { page-break-inside: avoid; }
    }

    /* ── Screen-only print button ── */
    .print-bar {
      position: fixed;
      top: 0; left: 0; right: 0;
      background: #B0022E;
      color: #fff;
      padding: .55rem 1.5rem;
      display: flex;
      align-items: center;
      gap: 1rem;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: .875rem;
      z-index: 100;
      box-shadow: 0 2px 8px rgba(0,0,0,.2);
    }
    .print-bar-msg { flex: 1; opacity: .9; }
    .print-btn {
      background: #fff;
      color: #B0022E;
      font-weight: 700;
      border: none;
      border-radius: 5px;
      padding: .4rem 1.1rem;
      cursor: pointer;
      font-size: .875rem;
    }
    .print-btn:hover { background: #ffe4e8; }
    @media print { .print-bar { display: none; } body { padding-top: 0; } }
    @media screen { body { padding-top: 3rem; } }
  </style>
</head>
<body>

  <!-- Screen-only print prompt -->
  <div class="print-bar no-print">
    <span class="print-bar-msg">
      📄 Your format check report is ready. Use <strong>Save as PDF</strong> in the print dialog.
    </span>
    <button class="print-btn" onclick="window.print()">Save as PDF</button>
    <button class="print-btn" onclick="this.parentElement.style.display='none'" style="background:transparent;color:#fff;font-weight:400;">✕</button>
  </div>

  <!-- Report header -->
  <div class="report-header">
    <div class="report-header-left">
      <h1>UNLV Thesis Format Check Report</h1>
      <p>University of Nevada, Las Vegas · Graduate College</p>
    </div>
    <div class="report-score-circle">
      <div class="report-score-num">${result.score}</div>
      <div class="report-score-label">/ 100</div>
    </div>
  </div>

  <!-- Meta -->
  <div class="meta">
    <span><strong>File:</strong> ${escapeHtml(result.fileName)}</span>
    <span><strong>Pages:</strong> ${result.totalPages}</span>
    <span><strong>Analyzed:</strong> ${date}</span>
  </div>

  <!-- Summary cards -->
  <div class="summary">
    <div class="summary-card pass">
      <div class="num">${passed}</div><div class="lbl">Passed</div>
    </div>
    <div class="summary-card fail">
      <div class="num">${failed}</div><div class="lbl">Failed</div>
    </div>
    <div class="summary-card warn">
      <div class="num">${warning}</div><div class="lbl">Warning</div>
    </div>
    <div class="summary-card manual">
      <div class="num">${manual}</div><div class="lbl">Manual Review</div>
    </div>
  </div>

  <!-- Disclaimer -->
  <div class="disclaimer">
    <strong>⚠ Disclaimer:</strong> This report is generated by automated heuristic analysis and does
    <strong>NOT</strong> constitute official UNLV Graduate College approval. All results marked
    <em>Warning</em>, <em>Failed</em>, or <em>Needs Manual Review</em> must be verified by a human
    reviewer before submission. Reference:
    <a href="https://www.unlv.edu/sites/default/files/media/document/2022-09/Graduate-ThesisandDissertationFormatReviewChecklist.pdf">
      UNLV Graduate Thesis and Dissertation Format Review Checklist (2022)
    </a>.
  </div>

  <!-- Section tables -->
  ${sectionsHTML}

  <!-- Footer -->
  <div class="report-footer">
    <span>
      Generated by <strong>UNLV Thesis Format Checker</strong> ·
      Built by Metehan Zorluoglu, Dept. of Electrical &amp; Computer Engineering, UNLV
    </span>
    <span>For official review, contact the UNLV Graduate College.</span>
  </div>

  <script>
    // Auto-open print dialog after a short delay so the page renders first
    window.addEventListener('load', () => setTimeout(() => window.print(), 600));
  </script>
</body>
</html>`;

  const win = window.open('', '_blank');
  if (!win) {
    alert('Pop-up blocked. Please allow pop-ups for this site and try again.');
    return;
  }
  win.document.write(html);
  win.document.close();
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function renderCheckRow(c: CheckResult): string {
  const statusLabel = {
    passed: 'Passed',
    failed: 'Failed',
    warning: 'Warning',
    manual: 'Manual Review',
  }[c.status];

  return `<tr>
    <td>${escapeHtml(c.ruleName)}</td>
    <td class="status-${c.status}">${statusLabel}</td>
    <td>${c.pages.join(', ') || '–'}</td>
    <td>${escapeHtml(c.explanation)}</td>
    <td>${c.suggestion ? escapeHtml(c.suggestion) : '–'}</td>
  </tr>`;
}

function scoreColor(score: number): string {
  if (score >= 80) return '#15803d';
  if (score >= 60) return '#92400e';
  return '#b91c1c';
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
