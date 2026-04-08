// ─── Status & Section Identifiers ────────────────────────────────────────────

export type CheckStatus = 'passed' | 'failed' | 'warning' | 'manual';

export type SectionId =
  | 'cover-page'
  | 'table-of-contents'
  | 'document-order'
  | 'margins'
  | 'page-numbers'
  | 'tables'
  | 'figures'
  | 'curriculum-vitae'
  | 'text'
  | 'font';

// ─── PDF Document Data ────────────────────────────────────────────────────────

/** A single text run extracted from a PDF page (via pdfjs-dist getTextContent). */
export interface TextItemData {
  text: string;
  x: number;        // distance from left edge, in PDF user-units (points)
  y: number;        // distance from BOTTOM edge (PDF coordinate origin is bottom-left)
  width: number;    // rendered width
  height: number;   // rendered height (approximated from font size)
  fontSize: number; // approximate font size in points
  fontName: string; // internal PDF font name
  pageIndex: number; // 0-indexed page number
}

export interface PageData {
  pageIndex: number;
  width: number;   // page width in PDF points  (1 pt = 1/72 inch)
  height: number;  // page height in PDF points
  textItems: TextItemData[];
}

export interface DocumentData {
  pages: PageData[];
  totalPages: number;
  fileName: string;
}

// ─── Highlights ───────────────────────────────────────────────────────────────

/**
 * A colored bounding box drawn over a PDF page canvas.
 * All position values are NORMALIZED (0–1) relative to the page dimensions.
 * Origin is TOP-LEFT of the page (converted from PDF's bottom-left origin).
 */
export interface Highlight {
  pageIndex: number;
  x: number;       // 0–1 from left
  y: number;       // 0–1 from top
  width: number;   // 0–1
  height: number;  // 0–1
  color: 'red' | 'yellow' | 'green';
  label?: string;
}

// ─── Check Results ────────────────────────────────────────────────────────────

export interface CheckResult {
  id: string;
  section: SectionId;
  ruleName: string;
  status: CheckStatus;
  explanation: string;
  confidence: number;      // 0–1 how confident the heuristic is
  pages: number[];         // 1-indexed page numbers involved
  highlights: Highlight[];
  ruleText?: string;       // Verbatim UNLV checklist rule
  suggestion?: string;     // Practical fix advice
}

export interface SectionResult {
  id: SectionId;
  label: string;
  checks: CheckResult[];
  passCount: number;
  failCount: number;
  warningCount: number;
  manualCount: number;
}

export interface AnalysisResult {
  fileName: string;
  totalPages: number;
  sections: SectionResult[];
  allChecks: CheckResult[];
  score: number;        // 0–100 (manual items excluded)
  timestamp: string;
}

// ─── Document Structure Options (asked before analysis) ──────────────────────

/**
 * User-confirmed facts about the PDF's page layout.
 * Collected via pre-analysis dialog before running the rules engine.
 */
export interface DocumentOptions {
  /** PDF page 1 is a cover/title page (no body text, no visible page number). */
  hasCoverPage: boolean;
  /** PDF page 2 (or 1 if no cover) is a copyright page (counted as "ii" but no visible number). */
  hasCopyrightPage: boolean;
}

// ─── App State ────────────────────────────────────────────────────────────────

export type AnalysisState =
  | { status: 'idle' }
  | { status: 'awaiting-options' }          // file selected, waiting for dialog
  | { status: 'loading'; progress: number }
  | { status: 'done'; result: AnalysisResult }
  | { status: 'error'; message: string };
