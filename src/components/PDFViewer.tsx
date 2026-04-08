/**
 * PDFViewer.tsx
 *
 * Renders a single PDF page at a time using pdfjs-dist onto a <canvas>.
 * A transparent overlay div sits on top to draw colored highlight boxes
 * corresponding to CheckResult.highlights.
 *
 * Props:
 *  - file:        the user-uploaded File (null when in demo mode)
 *  - currentPage: 1-indexed page number to render
 *  - totalPages:  total pages in the document
 *  - highlights:  all highlights from the active/selected check (or all checks)
 *  - onPageChange: callback when the user navigates
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { Highlight } from '../types';

// Worker is set in pdfParser.ts at module load; just confirm it's set here too.
if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.js`;
}

const ZOOM_LEVELS = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

interface Props {
  file: File | null;
  currentPage: number;
  totalPages: number;
  highlights: Highlight[];
  allHighlights: Highlight[];   // all highlights across all checks
  showAllHighlights: boolean;
  onPageChange: (page: number) => void;
}

export function PDFViewer({
  file,
  currentPage,
  totalPages,
  highlights,
  allHighlights,
  showAllHighlights,
  onPageChange,
}: Props) {
  const canvasRef    = useRef<HTMLCanvasElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const renderTaskRef = useRef<ReturnType<ReturnType<pdfjsLib.PDFPageProxy['render']>['promise']['then']> | null>(null);
  const pdfRef        = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const wheelCoolRef  = useRef(false);               // debounce rapid wheel events
  const [zoomIndex, setZoomIndex] = useState(2);     // default 1.0×
  const [rendering,  setRendering]  = useState(false);
  const [pageInput,  setPageInput]  = useState(String(currentPage));

  const scale = ZOOM_LEVELS[zoomIndex];

  // Load the PDF document when file changes
  useEffect(() => {
    if (!file) { pdfRef.current = null; return; }

    let cancelled = false;
    (async () => {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      if (!cancelled) pdfRef.current = pdf;
      // Trigger re-render by updating a dummy state (rendering flag)
      setRendering((r) => r);
    })();

    return () => { cancelled = true; };
  }, [file]);

  // Render current page whenever page/zoom/file changes
  useEffect(() => {
    if (!file || !pdfRef.current || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const pdf = pdfRef.current;

    let cancelled = false;
    setRendering(true);

    (async () => {
      try {
        const page = await pdf.getPage(currentPage);
        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        canvas.width  = viewport.width;
        canvas.height = viewport.height;

        const ctx = canvas.getContext('2d')!;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const renderTask = page.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
      } catch (err) {
        if (!cancelled) console.warn('PDF render error:', err);
      } finally {
        if (!cancelled) setRendering(false);
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, currentPage, scale, pdfRef.current]);

  // Keep page input in sync with prop
  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  const goToPrev = () => { if (currentPage > 1) onPageChange(currentPage - 1); };
  const goToNext = () => { if (currentPage < totalPages) onPageChange(currentPage + 1); };

  const handlePageInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const n = parseInt(pageInput, 10);
      if (!isNaN(n) && n >= 1 && n <= totalPages) onPageChange(n);
      else setPageInput(String(currentPage));
    }
  };

  const zoomIn  = () => setZoomIndex((i) => Math.min(i + 1, ZOOM_LEVELS.length - 1));
  const zoomOut = () => setZoomIndex((i) => Math.max(i - 1, 0));

  // ── Mouse-wheel page navigation ───────────────────────────────────────────
  // Intercept wheel events on the canvas area. If the canvas is not scrollable
  // (i.e. it fits within the viewport), treat up/down scroll as page navigation.
  // Debounce to prevent skipping multiple pages on a single flick.
  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el || !file) return;

    const onWheel = (e: WheelEvent) => {
      const el = canvasWrapRef.current!;
      const atTop    = el.scrollTop === 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;

      // Only hijack the event when we're already at the edge of the scrollable area
      if ((e.deltaY < 0 && atTop) || (e.deltaY > 0 && atBottom)) {
        e.preventDefault();
        if (wheelCoolRef.current) return;
        wheelCoolRef.current = true;
        setTimeout(() => { wheelCoolRef.current = false; }, 350);

        if (e.deltaY > 0) {
          onPageChange(Math.min(currentPage + 1, totalPages));
        } else {
          onPageChange(Math.max(currentPage - 1, 1));
        }
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [file, currentPage, totalPages, onPageChange]);

  // ── Keyboard page navigation (← → arrow keys) when viewer is focused ────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return; // don't hijack text fields
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        onPageChange(Math.min(currentPage + 1, totalPages));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        onPageChange(Math.max(currentPage - 1, 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentPage, totalPages, onPageChange]);

  // Determine which highlights to render on this page
  const activeHighlights = (showAllHighlights ? allHighlights : highlights).filter(
    (h) => h.pageIndex === currentPage - 1
  );

  if (!file) {
    return (
      <div className="pdf-viewer">
        <div className="pdf-empty">
          <div className="pdf-empty-icon">📄</div>
          <div className="pdf-empty-title">No PDF loaded</div>
          <div className="pdf-empty-sub">
            Upload a thesis PDF to see it rendered here with formatting highlights.
            <br />
            <span style={{ opacity: 0.7 }}>
              (Demo mode: results shown in the left panel are from a sample document)
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pdf-viewer">
      {/* Toolbar */}
      <div className="pdf-toolbar">
        {/* Navigation */}
        <button className="pdf-nav-btn" onClick={goToPrev} disabled={currentPage <= 1 || rendering} title="Previous page">◀</button>

        <input
          style={{
            width: 40,
            textAlign: 'center',
            border: '1px solid var(--border)',
            borderRadius: 4,
            padding: '2px 4px',
            fontSize: '.78rem',
          }}
          value={pageInput}
          onChange={(e) => setPageInput(e.target.value)}
          onKeyDown={handlePageInputKey}
          onBlur={() => setPageInput(String(currentPage))}
          disabled={rendering}
        />

        <span className="pdf-toolbar-label">/ {totalPages}</span>
        <button className="pdf-nav-btn" onClick={goToNext} disabled={currentPage >= totalPages || rendering} title="Next page">▶</button>

        <div style={{ flex: 1 }} />

        {/* Highlight toggle */}
        <span className="pdf-toolbar-label" style={{ marginRight: '.25rem' }}>Highlights:</span>
        {activeHighlights.length > 0 ? (
          <span style={{ fontSize: '.72rem', color: 'var(--unlv-scarlet)', fontWeight: 600 }}>
            {activeHighlights.length} on this page
          </span>
        ) : (
          <span style={{ fontSize: '.72rem', color: 'var(--text-muted)' }}>none on this page</span>
        )}

        <div style={{ flex: 1 }} />

        {/* Zoom */}
        <button className="pdf-zoom-btn" onClick={zoomOut} disabled={zoomIndex === 0} title="Zoom out">−</button>
        <span className="pdf-zoom-label">{Math.round(scale * 100)}%</span>
        <button className="pdf-zoom-btn" onClick={zoomIn} disabled={zoomIndex === ZOOM_LEVELS.length - 1} title="Zoom in">+</button>

        {rendering && (
          <span style={{ fontSize: '.72rem', color: 'var(--text-muted)', marginLeft: '.5rem' }}>
            ⏳ Rendering…
          </span>
        )}
      </div>

      {/* Canvas + overlay */}
      <div className="pdf-canvas-wrap" ref={canvasWrapRef}>
        <div className="pdf-page-container">
          <canvas ref={canvasRef} className="pdf-canvas" />

          {/* Highlight overlay */}
          {canvasRef.current && (
            <HighlightOverlay
              highlights={activeHighlights}
              canvasWidth={canvasRef.current.width}
              canvasHeight={canvasRef.current.height}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Highlight Overlay ─────────────────────────────────────────────────────────

function HighlightOverlay({
  highlights,
  canvasWidth,
  canvasHeight,
}: {
  highlights: Highlight[];
  canvasWidth: number;
  canvasHeight: number;
}) {
  if (canvasWidth === 0 || canvasHeight === 0) return null;

  return (
    <div
      className="pdf-overlay"
      style={{ width: canvasWidth, height: canvasHeight }}
    >
      {highlights.map((h, i) => {
        const left   = h.x * canvasWidth;
        const top    = h.y * canvasHeight;
        const width  = h.width * canvasWidth;
        const height = h.height * canvasHeight;

        return (
          <div
            key={i}
            className={`pdf-highlight pdf-highlight-${h.color}`}
            style={{ left, top, width, height }}
            title={h.label}
          >
            {h.label && (
              <div className="pdf-highlight-label">{h.label}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}
