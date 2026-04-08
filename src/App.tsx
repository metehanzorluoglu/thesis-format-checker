import React, { useCallback, useRef, useState } from 'react';
import type { AnalysisResult, AnalysisState, CheckResult, DocumentOptions, Highlight } from './types';
import { parsePDF } from './engine/pdfParser';
import { runAnalysis } from './engine/rulesEngine';
import { MOCK_RESULT } from './utils/mockData';
import { TopBar } from './components/TopBar';
import { UploadArea } from './components/UploadArea';
import { ChecklistPanel } from './components/ChecklistPanel';
import { PDFViewer } from './components/PDFViewer';
import { IssueDetailPanel } from './components/IssueDetailPanel';
import { DocumentOptionsDialog } from './components/DocumentOptionsDialog';
import { CoverPage } from './components/CoverPage';

export default function App() {
  const [showCover, setShowCover] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisState>({ status: 'idle' });
  const [selectedCheck, setSelectedCheck] = useState<CheckResult | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [showAllHighlights, setShowAllHighlights] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // The active result (real or demo)
  const isDemo = analysis.status !== 'done';
  const result: AnalysisResult | null =
    analysis.status === 'done' ? analysis.result : MOCK_RESULT;

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handleFile = useCallback((f: File) => {
    setFile(f);
    setSelectedCheck(null);
    setAnalysis({ status: 'idle' });
    setCurrentPage(1);
    setTotalPages(0);
  }, []);

  // Step 1: user clicks "Analyze" → show the options dialog
  const handleAnalyze = useCallback(() => {
    if (!file) return;
    setAnalysis({ status: 'awaiting-options' });
    setSelectedCheck(null);
  }, [file]);

  // Step 2: user confirms options in dialog → run analysis
  const handleOptionsConfirm = useCallback(async (options: DocumentOptions) => {
    if (!file) return;

    setAnalysis({ status: 'loading', progress: 0 });

    try {
      const doc = await parsePDF(file, (progress) => {
        setAnalysis({ status: 'loading', progress });
      });

      setTotalPages(doc.totalPages);
      const result = await runAnalysis(doc, options);
      setAnalysis({ status: 'done', result });
    } catch (err) {
      console.error(err);
      setAnalysis({
        status: 'error',
        message: err instanceof Error ? err.message : 'Unknown error during analysis.',
      });
    }
  }, [file]);

  const handleSelectCheck = useCallback((check: CheckResult) => {
    setSelectedCheck((prev) => (prev?.id === check.id ? null : check));
    // Jump to the first page mentioned in the check
    if (check.pages.length > 0 && file) {
      setCurrentPage(check.pages[0]);
    }
    setShowAllHighlights(false);
  }, [file]);

  const handleJumpToPage = useCallback((page: number) => {
    if (page >= 1 && page <= (totalPages || MOCK_RESULT.totalPages)) {
      setCurrentPage(page);
    }
  }, [totalPages]);

  const handleCloseDetail = useCallback(() => {
    setSelectedCheck(null);
    setShowAllHighlights(true);
  }, []);

  // Gather highlights for the PDF viewer
  const selectedHighlights: Highlight[] = selectedCheck?.highlights ?? [];
  const allHighlights: Highlight[] =
    result?.allChecks.flatMap((c) => c.highlights) ?? [];

  const analyzing = analysis.status === 'loading';
  const progress = analysis.status === 'loading' ? analysis.progress : 0;

  if (showCover) {
    return <CoverPage onEnter={() => setShowCover(false)} />;
  }

  return (
    <div className="app">
      {/* Pre-analysis document options dialog */}
      {analysis.status === 'awaiting-options' && file && (
        <DocumentOptionsDialog
          fileName={file.name}
          onConfirm={handleOptionsConfirm}
        />
      )}

      {/* Fixed top bar */}
      <TopBar
        result={result}
        onUploadClick={() => fileInputRef.current?.click()}
        analyzing={analyzing}
      />

      {/* Disclaimer banner */}
      <div className="disclaimer">
        ⚠️ This tool provides an automated preliminary format review based on the UNLV formatting
        checklist. <strong>Final approval depends on official manual review.</strong>
      </div>

      {/* Hidden global file input (triggered from TopBar) */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = '';
        }}
      />

      {/* Main body */}
      <div className="app-body">
        {/* ── Left sidebar ─────────────────────────────────────────────────── */}
        <aside className="sidebar">
          <div className="sidebar-header">
            <h2>Format Checklist</h2>
          </div>

          {/* Upload / progress area */}
          <UploadArea
            file={file}
            onFile={handleFile}
            onAnalyze={handleAnalyze}
            analyzing={analyzing}
            progress={progress}
            isDemo={isDemo}
          />

          {/* Error state */}
          {analysis.status === 'error' && (
            <div style={{
              margin: '.5rem .75rem',
              padding: '.5rem .75rem',
              background: '#fee2e2',
              border: '1px solid #fca5a5',
              borderRadius: 6,
              fontSize: '.78rem',
              color: '#b91c1c',
            }}>
              ❌ {analysis.message}
            </div>
          )}

          {/* Checklist results */}
          {result && (
            <ChecklistPanel
              result={result}
              selectedCheck={selectedCheck}
              onSelectCheck={handleSelectCheck}
            />
          )}
        </aside>

        {/* ── Main panel ───────────────────────────────────────────────────── */}
        <main className="main-panel">
          {/* Show all highlights toggle */}
          {file && result && (
            <div style={{
              padding: '.4rem .875rem',
              background: 'var(--surface)',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              gap: '.75rem',
              fontSize: '.75rem',
              color: 'var(--text-muted)',
            }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '.3rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showAllHighlights}
                  onChange={(e) => {
                    setShowAllHighlights(e.target.checked);
                    if (e.target.checked) setSelectedCheck(null);
                  }}
                />
                Show all highlights
              </label>
              {!showAllHighlights && selectedCheck && (
                <span style={{ color: 'var(--unlv-scarlet)', fontWeight: 600 }}>
                  Showing highlights for: {selectedCheck.ruleName}
                </span>
              )}
              <div style={{ flex: 1 }} />
              <span>
                🔴 Violation &nbsp; 🟡 Warning &nbsp; 🟢 Passed region
              </span>
            </div>
          )}

          {/* PDF viewer */}
          <PDFViewer
            file={file}
            currentPage={currentPage}
            totalPages={totalPages || result?.totalPages || 1}
            highlights={selectedHighlights}
            allHighlights={allHighlights}
            showAllHighlights={showAllHighlights}
            onPageChange={setCurrentPage}
          />

          {/* Issue detail panel (bottom drawer) */}
          {selectedCheck && (
            <IssueDetailPanel
              check={selectedCheck}
              onClose={handleCloseDetail}
              onJumpToPage={handleJumpToPage}
            />
          )}
        </main>
      </div>
    </div>
  );
}
