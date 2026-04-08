/**
 * margins.ts – Margin checks.
 *
 * Official checklist items:
 *  ✓ 1" margin on the left for all pages
 *  ✓ 1" margin on the right for all pages
 *  ✓ 1" margin on the top for all pages
 *  ✓ 1" margin on the bottom for all pages
 *  ✓ All chapters and major section titles start at the same point on the page
 *
 * Heuristic: US Letter = 612 × 792 pt; 1 inch = 72 pt.
 * We sample body pages (skipping the first 5) and measure the outermost
 * text bounding-box edges relative to the page boundaries.
 */

import type { CheckResult, DocumentData, DocumentOptions } from '../../types';

const INCH = 72;        // 1 inch in PDF points
const TOLERANCE = 18;   // ±0.25 inch tolerance before flagging

interface PageViolation { side: string; page: number; value: number }

interface MarginStats {
  minLeft:      number;
  maxRight:     number;
  topMargin:    number;  // smallest (page.height - maxTextY) across pages
  bottomMargin: number;  // smallest minTextY across pages
  pageW:        number;
  pageH:        number;
  violations:   PageViolation[];
}

function analyzeMargins(doc: DocumentData): MarginStats {
  const start = Math.min(5, Math.floor(doc.totalPages * 0.1));
  const end   = Math.max(doc.totalPages - 5, Math.ceil(doc.totalPages * 0.9));
  const samplePages = doc.pages.slice(start, end + 1);

  let minLeft   = Infinity;
  let maxRight  = -Infinity;
  let minTopMargin    = Infinity;  // smallest measured top margin
  let minBottomMargin = Infinity;  // smallest measured bottom margin
  let pageW = 612;
  let pageH = 792;
  const violations: PageViolation[] = [];

  for (const page of samplePages) {
    pageW = page.width;
    pageH = page.height;

    // Exclude very short items (page numbers, single chars)
    const body = page.textItems.filter(
      (t) => t.text.trim().length > 2 && t.width > 10
    );
    if (body.length === 0) continue;

    const leftEdge   = Math.min(...body.map((t) => t.x));
    const rightEdge  = Math.max(...body.map((t) => t.x + t.width));
    const maxTextY   = Math.max(...body.map((t) => t.y));       // highest y = near top of page
    const minTextY   = Math.min(...body.map((t) => t.y));       // lowest y  = near bottom

    const topMarginThisPage    = pageH - maxTextY;
    const bottomMarginThisPage = minTextY;
    const rightMarginThisPage  = pageW - rightEdge;

    if (leftEdge            < minLeft)   minLeft   = leftEdge;
    if (rightEdge           > maxRight)  maxRight  = rightEdge;
    if (topMarginThisPage   < minTopMargin)    minTopMargin    = topMarginThisPage;
    if (bottomMarginThisPage < minBottomMargin) minBottomMargin = bottomMarginThisPage;

    if (leftEdge            < INCH - TOLERANCE) violations.push({ side: 'left',   page: page.pageIndex + 1, value: leftEdge });
    if (rightMarginThisPage < INCH - TOLERANCE) violations.push({ side: 'right',  page: page.pageIndex + 1, value: rightMarginThisPage });
    if (topMarginThisPage   < INCH - TOLERANCE) violations.push({ side: 'top',    page: page.pageIndex + 1, value: topMarginThisPage });
    if (bottomMarginThisPage < INCH - TOLERANCE) violations.push({ side: 'bottom', page: page.pageIndex + 1, value: bottomMarginThisPage });
  }

  return {
    minLeft,
    maxRight,
    topMargin:    minTopMargin,
    bottomMargin: minBottomMargin,
    pageW,
    pageH,
    violations,
  };
}

export function checkMargins(doc: DocumentData, _options: DocumentOptions): CheckResult[] {
  const results: CheckResult[] = [];

  if (doc.totalPages < 3) {
    return [{
      id: 'margins-insufficient-data',
      section: 'margins',
      ruleName: 'Margin Check',
      status: 'manual',
      explanation: 'Not enough pages to perform a reliable margin analysis. Please verify margins manually.',
      confidence: 0,
      pages: [],
      highlights: [],
      ruleText: '1" margin on all four sides (left, right, top, bottom) for all pages.',
    }];
  }

  const stats = analyzeMargins(doc);
  const { minLeft, maxRight, topMargin, bottomMargin, pageW, pageH, violations } = stats;

  // Helper
  function marginCheck(
    id: string,
    label: string,
    side: string,
    measured: number,
    pageSizeEdge: number
  ): CheckResult {
    const actual = pageSizeEdge === 0 ? measured : measured;
    const ok = actual >= INCH - TOLERANCE;
    const actualInch = (actual / 72).toFixed(2);
    const sideViolations = violations.filter((v) => v.side === side);

    return {
      id,
      section: 'margins',
      ruleName: label,
      status: ok ? 'passed' : actual < INCH - 36 ? 'failed' : 'warning',
      explanation: ok
        ? `${side.charAt(0).toUpperCase() + side.slice(1)} margin appears ≥ 1″ (~${actualInch}″ minimum detected across sampled pages).`
        : `${side.charAt(0).toUpperCase() + side.slice(1)} margin may be too narrow (~${actualInch}″ detected; 1.00″ required). ${sideViolations.length} sampled page(s) flagged.`,
      confidence: 0.70,
      pages: sideViolations.slice(0, 5).map((v) => v.page),
      highlights: [],
      ruleText: `1" margin on the ${side} for all pages.`,
      suggestion: !ok
        ? `In Word: Layout → Margins → Custom Margins → set ${side} margin to 1.0″.`
        : undefined,
    };
  }

  results.push(marginCheck('margins-left',   '1″ Left Margin',   'left',   minLeft,             0));
  results.push(marginCheck('margins-right',  '1″ Right Margin',  'right',  pageW - maxRight,     0));
  results.push(marginCheck('margins-top',    '1″ Top Margin',    'top',    topMargin,            0));
  results.push(marginCheck('margins-bottom', '1″ Bottom Margin', 'bottom', bottomMargin,         0));

  // ── All chapters/section titles start at the same vertical point ──────────
  const HEADING_PATTERN = /^\s*(chapter|appendix|abstract|references|bibliography|curriculum vitae|introduction|conclusion)\s*/i;
  const headingYPositions: number[] = [];

  for (const page of doc.pages) {
    for (const item of page.textItems) {
      if (HEADING_PATTERN.test(item.text) && item.text.trim().length > 3) {
        // y from TOP of page = pageHeight - item.y (PDF bottom-origin)
        const yFromTop = page.height - item.y;
        headingYPositions.push(yFromTop);
      }
    }
  }

  let headingStartConsistent = true;
  let headingVariance = 0;

  if (headingYPositions.length >= 2) {
    const minY = Math.min(...headingYPositions);
    const maxY = Math.max(...headingYPositions);
    headingVariance = maxY - minY;
    // Allow ±18pt (~0.25in) variation for headings on normal vs. chapter-start pages
    headingStartConsistent = headingVariance <= 36;
  }

  results.push({
    id: 'margins-heading-start-consistent',
    section: 'margins',
    ruleName: 'Chapter/Section Titles Start at Same Point',
    status:
      headingYPositions.length < 2 ? 'manual'
      : headingStartConsistent ? 'passed'
      : 'warning',
    explanation:
      headingYPositions.length < 2
        ? 'Not enough section headings detected to verify consistent starting position. Please verify manually.'
        : headingStartConsistent
        ? `${headingYPositions.length} heading(s) detected. Vertical start positions are consistent (variance ≤ ${headingVariance.toFixed(0)} pt).`
        : `Section heading vertical positions vary by ~${headingVariance.toFixed(0)} pt (${(headingVariance / 72).toFixed(2)}″), which may indicate inconsistent chapter/section title placement.`,
    confidence: headingYPositions.length >= 2 ? 0.65 : 0,
    pages: [],
    highlights: [],
    ruleText: 'All chapters and major section titles start at the same point on the page.',
    suggestion: !headingStartConsistent
      ? 'Ensure all chapter and major section headings begin at the same distance from the top of the page. Using Word\'s Heading styles will apply consistent spacing automatically.'
      : undefined,
  });

  return results;
}
