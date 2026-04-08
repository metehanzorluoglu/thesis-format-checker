/**
 * textRules.ts – Body text formatting checks.
 *
 * Official checklist items:
 *  M  No editing marks present in text
 *  ✓  No headers (running headers)
 *  ✓  No footers (other than page numbers)
 *  ✓  All chapters AND appendices start on a new page
 *  M  All text (except figures/images/appendices) is in black
 *  ✓  All sections are double-spaced
 *       Exceptions: captions, footnotes, long quotations, bibliographic
 *       references, table/figure titles, inserted materials, CV
 */

import type { CheckResult, DocumentData, DocumentOptions, Highlight } from '../../types';
import { findTOCPage } from './tableOfContents';

// Matches chapter AND appendix headings (both must start on new pages)
const NEW_PAGE_HEADING = /^\s*(chapter\s+[0-9IVXLCDM]+|appendix\s*[A-Z]?|introduction|conclusion)\s*$/i;
const CHAPTER_HEADING_RE = /^\s*chapter\s+\d+/i;
const MAX_TOC_SPAN = 14;

export function checkTextRules(doc: DocumentData, _options: DocumentOptions): CheckResult[] {
  const results: CheckResult[] = [];
  if (doc.pages.length < 3) return results;

  // ── 1. No editing marks ───────────────────────────────────────────────────
  // Track-changes and comment marks are not stored in the PDF text layer —
  // this must be a manual check.
  results.push({
    id: 'text-no-editing-marks',
    section: 'text',
    ruleName: 'No Editing Marks Present',
    status: 'manual',
    explanation:
      'Editing marks (tracked changes, comments, revision marks) cannot be detected from the PDF text layer. Please verify that all track changes are accepted and all comments are deleted before submission.',
    confidence: 0,
    pages: [],
    highlights: [],
    ruleText: 'No editing marks present in text.',
    suggestion:
      'In Word: Review tab → Accept All Changes → Delete All Comments. Then save and re-export to PDF.',
  });

  // ── 2 & 3. No running headers or footers ──────────────────────────────────
  // Heuristic: text repeating across ≥ 30% of body pages in the top or bottom
  // 8% zone is flagged as a probable running header/footer.
  const bodyPages = doc.pages.slice(3);
  const topTexts    = new Map<string, number>();
  const bottomTexts = new Map<string, number>();

  for (const page of bodyPages) {
    const seenTop = new Set<string>();
    const seenBot = new Set<string>();

    for (const t of page.textItems) {
      const key = t.text.trim().toLowerCase();
      if (key.length < 3) continue;

      if (t.y > page.height * 0.92) {
        if (!seenTop.has(key)) { seenTop.add(key); topTexts.set(key, (topTexts.get(key) ?? 0) + 1); }
      }
      if (t.y < page.height * 0.08 && !/^\d{1,4}$/.test(key)) {
        if (!seenBot.has(key)) { seenBot.add(key); bottomTexts.set(key, (bottomTexts.get(key) ?? 0) + 1); }
      }
    }
  }

  const minRepeat = Math.max(3, Math.ceil(bodyPages.length * 0.30));
  const headerCandidates = [...topTexts.entries()].filter(([, c]) => c >= minRepeat);
  const footerCandidates = [...bottomTexts.entries()].filter(([, c]) => c >= minRepeat);

  // Running header check
  const headerHLs: Highlight[] = [];
  if (headerCandidates.length > 0 && bodyPages.length > 2) {
    headerHLs.push({
      pageIndex: bodyPages[2].pageIndex,
      x: 0, y: 0, width: 1, height: 0.08,
      color: 'yellow',
      label: 'Possible running header',
    });
  }

  results.push({
    id: 'text-no-headers',
    section: 'text',
    ruleName: 'No Running Headers',
    status: headerCandidates.length === 0 ? 'passed' : 'warning',
    explanation:
      headerCandidates.length === 0
        ? 'No repeating running headers detected in body pages.'
        : `Possible running header(s) detected — text repeating on ≥${minRepeat} body pages: ${headerCandidates.slice(0, 3).map(([t]) => `"${t}"`).join(', ')}. Running headers are not permitted.`,
    confidence: 0.65,
    pages: headerCandidates.length > 0 ? bodyPages.slice(2, 7).map((p) => p.pageIndex + 1) : [],
    highlights: headerHLs,
    ruleText: 'No headers.',
    suggestion: headerCandidates.length > 0
      ? 'In Word: Insert → Header & Footer → click in the header area → select all → delete. Repeat for every section of the document.'
      : undefined,
  });

  // Running footer check
  results.push({
    id: 'text-no-footers',
    section: 'text',
    ruleName: 'No Running Footers (Except Page Numbers)',
    status: footerCandidates.length === 0 ? 'passed' : 'warning',
    explanation:
      footerCandidates.length === 0
        ? 'No unexpected repeating footer text detected.'
        : `Possible running footer(s) detected: ${footerCandidates.slice(0, 3).map(([t]) => `"${t}"`).join(', ')}. Only page numbers are permitted in the footer area.`,
    confidence: 0.62,
    pages: footerCandidates.length > 0 ? bodyPages.slice(2, 7).map((p) => p.pageIndex + 1) : [],
    highlights: [],
    ruleText: 'No footers.',
    suggestion: footerCandidates.length > 0
      ? 'In Word: Insert → Header & Footer → click in the footer area → delete all content except the page number field.'
      : undefined,
  });

  // ── 4. Chapters AND appendices start on new pages ─────────────────────────
  const tocPgIdx = findTOCPage(doc);
  const newPageHeadingPages: number[] = [];
  const notOnNewPage: number[] = [];
  const notOnNewPageHLs: Highlight[] = [];

  for (const page of doc.pages) {
    // Skip TOC pages — chapter entries there are just listings, not real headings
    if (tocPgIdx !== -1 && page.pageIndex <= tocPgIdx + MAX_TOC_SPAN) continue;

    const headings = page.textItems.filter((t) => NEW_PAGE_HEADING.test(t.text));
    if (headings.length === 0) continue;

    newPageHeadingPages.push(page.pageIndex + 1);

    // "Starts on a new page" = heading appears in the top 35% of the page
    const headingNearTop = headings.some((t) => t.y > page.height * 0.60);
    if (!headingNearTop) {
      notOnNewPage.push(page.pageIndex + 1);
      notOnNewPageHLs.push({
        pageIndex: page.pageIndex,
        x: 0, y: 0, width: 1, height: 1,
        color: 'yellow',
        label: 'Chapter/appendix not at top of page',
      });
    }
  }

  results.push({
    id: 'text-chapters-new-page',
    section: 'text',
    ruleName: 'Chapters & Appendices Start on New Pages',
    status:
      newPageHeadingPages.length === 0 ? 'manual'
      : notOnNewPage.length === 0 ? 'passed'
      : 'warning',
    explanation:
      newPageHeadingPages.length === 0
        ? 'No chapter or appendix headings detected. Please verify manually that each chapter and appendix begins on its own page.'
        : notOnNewPage.length === 0
        ? `${newPageHeadingPages.length} chapter/appendix heading(s) detected; each appears near the top of its page.`
        : `${notOnNewPage.length} chapter/appendix heading(s) do not appear near the top of their page, possibly not starting on a new page (pages: ${notOnNewPage.slice(0, 5).join(', ')}).`,
    confidence: newPageHeadingPages.length > 0 ? 0.70 : 0.20,
    pages: notOnNewPage.slice(0, 5),
    highlights: notOnNewPageHLs.slice(0, 4),
    ruleText: 'All chapters and appendices should start on a new page.',
    suggestion: notOnNewPage.length > 0
      ? 'Insert a page break before each chapter and appendix heading. In Word: place cursor before the heading → Ctrl+Enter (or Layout → Breaks → Page).'
      : undefined,
  });

  // ── 5. Text color black ───────────────────────────────────────────────────
  results.push({
    id: 'text-color-black',
    section: 'text',
    ruleName: 'All Body Text in Black',
    status: 'manual',
    explanation:
      'Text color cannot be reliably verified from the PDF text extraction layer. Please manually confirm that all body text (excluding content within figures, images, and appendices) is printed in black.',
    confidence: 0,
    pages: [],
    highlights: [],
    ruleText:
      'All text with the exception of text found in figures, images, or appendices is in black.',
    suggestion:
      'In Word: Ctrl+A → Home → Font Color dropdown → Automatic (black). Then spot-check figures separately.',
  });

  // ── 6. Double spacing ─────────────────────────────────────────────────────
  // Estimate by measuring vertical gaps between consecutive text items.
  // Double spacing at 12pt → ~28–32pt between baselines.
  // Sample from the first chapter body page onwards to avoid front-matter
  // (TOC, acknowledgements) which is legitimately single-spaced.
  let chapterStartPageIdx = -1;
  for (const page of doc.pages) {
    if (tocPgIdx !== -1 && page.pageIndex <= tocPgIdx + MAX_TOC_SPAN) continue;
    if (page.textItems.some((t) => CHAPTER_HEADING_RE.test(t.text) && t.y > page.height * 0.55)) {
      chapterStartPageIdx = page.pageIndex;
      break;
    }
  }
  // Fall back to 15% into document if no chapter heading found
  const spacingSampleStart = chapterStartPageIdx !== -1
    ? chapterStartPageIdx
    : Math.min(15, Math.floor(doc.pages.length * 0.15));
  const spacingSamplePages = doc.pages.slice(spacingSampleStart, spacingSampleStart + 15);

  const allGaps: number[] = [];
  for (const page of spacingSamplePages) {
    const sorted = [...page.textItems]
      .filter((t) => t.text.trim().length > 3)
      .sort((a, b) => b.y - a.y); // descending y = top-to-bottom reading order

    for (let i = 1; i < sorted.length; i++) {
      const gap = sorted[i - 1].y - sorted[i].y;
      if (gap > 5 && gap < 65) allGaps.push(gap);
    }
  }

  const medianGap = allGaps.length > 0
    ? allGaps.sort((a, b) => a - b)[Math.floor(allGaps.length / 2)]
    : null;

  const spacingStatus =
    medianGap === null ? 'manual'
    : medianGap >= 22  ? 'passed'    // ≥22pt ≈ double-spaced
    : medianGap >= 16  ? 'warning'   // 16–22pt ≈ 1.5× spaced
    : 'failed';                       // <16pt ≈ single-spaced

  results.push({
    id: 'text-double-spacing',
    section: 'text',
    ruleName: 'Body Text Double-Spaced',
    status: spacingStatus,
    explanation:
      medianGap === null
        ? 'Not enough text data to estimate line spacing. Please verify double spacing manually.'
        : spacingStatus === 'passed'
        ? `Median line-gap is ~${medianGap.toFixed(0)} pt, consistent with double spacing (≥ 22 pt expected at 12 pt font).`
        : spacingStatus === 'warning'
        ? `Median line-gap is ~${medianGap.toFixed(0)} pt. This may indicate 1.5× spacing. Double spacing requires ~22–32 pt between baselines at 12 pt font.`
        : `Median line-gap is ~${medianGap.toFixed(0)} pt, suggesting single spacing. All body text must be double-spaced.`,
    confidence: medianGap !== null ? 0.65 : 0,
    pages: [],
    highlights: [],
    ruleText:
      'All sections are double-spaced. Exceptions: captions, footnotes, long quotations, bibliographic references, table/figure titles and descriptions, inserted materials (tables, images, diagrams, graphs), and the Curriculum Vitae.',
    suggestion: spacingStatus !== 'passed' && spacingStatus !== 'manual'
      ? 'Select all body text → Home → Line and Paragraph Spacing → 2.0. Do NOT change spacing inside captions, footnotes, block quotations, references, or the CV, as these are single-spaced exceptions.'
      : undefined,
  });

  return results;
}
