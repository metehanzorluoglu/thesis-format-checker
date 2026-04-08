/**
 * pageNumbers.ts – Page number placement and style checks.
 *
 * Official checklist items:
 *  ✓ Page numbers are used (body pages have numbers)
 *  ✓ All page numbers are bottom center
 *  ✓ No page number on Cover Page
 *  ✓ No page number on Copyright page (if present)
 *  ✓ Abstract starts on page iii
 *  ✓ All front materials after abstract but before chapter 1 use lowercase Roman numerals
 *  ✓ Arabic numerals starting on first page of first chapter (page 1)
 *  ✓ No blank pages in the document
 */

import type { CheckResult, DocumentData, DocumentOptions, Highlight } from '../../types';

const ROMAN  = /^[ivxlcdmIVXLCDM]+$/;
const ARABIC = /^\d+$/;

interface PageNumberInfo {
  pageIndex: number;
  text: string;
  x: number; y: number;
  width: number; height: number;
  pageWidth: number; pageHeight: number;
}

function findPageNumber(page: DocumentData['pages'][0]): PageNumberInfo | null {
  const bottomZone = page.height * 0.10;
  const candidates = page.textItems.filter((t) => {
    const raw = t.text.trim();
    return t.y < bottomZone && (ROMAN.test(raw) || ARABIC.test(raw)) && raw.length <= 5;
  });
  if (candidates.length === 0) return null;

  const center = page.width / 2;
  candidates.sort((a, b) =>
    Math.abs((a.x + a.width / 2) - center) - Math.abs((b.x + b.width / 2) - center)
  );

  const t = candidates[0];
  return { pageIndex: page.pageIndex, text: t.text.trim(), x: t.x, y: t.y, width: t.width, height: t.height, pageWidth: page.width, pageHeight: page.height };
}

function makeHL(info: PageNumberInfo, color: 'red' | 'yellow' | 'green', label: string): Highlight {
  return {
    pageIndex: info.pageIndex,
    x: info.x / info.pageWidth,
    y: (info.pageHeight - info.y - info.height) / info.pageHeight,
    width:  Math.max(info.width  / info.pageWidth,  0.05),
    height: Math.max(info.height / info.pageHeight, 0.025),
    color, label,
  };
}

/** Find the page index of a page whose text matches a pattern */
function findPageIndexByText(doc: DocumentData, pattern: RegExp, maxPage = 15): number {
  for (const page of doc.pages.slice(0, maxPage)) {
    if (page.textItems.some((t) => pattern.test(t.text))) return page.pageIndex;
  }
  return -1;
}

export function checkPageNumbers(doc: DocumentData, options: DocumentOptions): CheckResult[] {
  const results: CheckResult[] = [];
  if (doc.pages.length === 0) return results;

  // Number of known "special" front pages with no visible page number.
  // cover page = 1 page (if present), copyright page = 1 page (if present).
  const specialPageCount = (options.hasCoverPage ? 1 : 0) + (options.hasCopyrightPage ? 1 : 0);

  // ── 1. No page number on cover ────────────────────────────────────────────
  if (options.hasCoverPage) {
    const coverPgNum = findPageNumber(doc.pages[0]);
    results.push({
      id: 'pgnum-cover-none',
      section: 'page-numbers',
      ruleName: 'No Page Number on Cover',
      status: coverPgNum ? 'failed' : 'passed',
      explanation: coverPgNum
        ? `Page number "${coverPgNum.text}" found on the cover page. The cover page must not display a page number.`
        : 'No page number detected on the cover page.',
      confidence: 0.85,
      pages: [1],
      highlights: coverPgNum ? [makeHL(coverPgNum, 'red', 'Remove page number')] : [],
      ruleText: 'No page number on Cover Page.',
      suggestion: coverPgNum
        ? 'Suppress page numbering on the first page. In Word: check "Different First Page" in Header & Footer options, then delete the number from the first-page footer.'
        : undefined,
    });
  }

  // ── 2. No page number on Copyright page ───────────────────────────────────
  if (options.hasCopyrightPage) {
    // Prefer the user-confirmed index (cover=page0 → copyright=page1), but also
    // fall back to a text search in case the copyright page is not at index 1.
    const confirmedCopyrightIdx = options.hasCoverPage ? 1 : 0;
    const textSearchIdx = findPageIndexByText(doc, /copyright/i, 6);
    const copyrightPageIdx = textSearchIdx !== -1 ? textSearchIdx : confirmedCopyrightIdx;

    if (copyrightPageIdx < doc.pages.length) {
      const copyrightPgNum = findPageNumber(doc.pages[copyrightPageIdx]);
      results.push({
        id: 'pgnum-copyright-none',
        section: 'page-numbers',
        ruleName: 'No Page Number on Copyright Page',
        status: copyrightPgNum ? 'failed' : 'passed',
        explanation: copyrightPgNum
          ? `Page number "${copyrightPgNum.text}" found on the copyright page (page ${copyrightPageIdx + 1}). The copyright page must not display a page number.`
          : `No page number detected on the copyright page (page ${copyrightPageIdx + 1}).`,
        confidence: 0.80,
        pages: [copyrightPageIdx + 1],
        highlights: copyrightPgNum ? [makeHL(copyrightPgNum, 'red', 'Remove page number')] : [],
        ruleText: 'No page number on copyright page.',
        suggestion: copyrightPgNum
          ? 'Remove the page number from the copyright page footer. In Word, this page can share the "Different First Page" section with the cover page if they are in the same section.'
          : undefined,
      });
    }
  }

  // ── 3. Collect page numbers across body pages (skip special front pages) ──
  const allNums: PageNumberInfo[] = [];
  for (const page of doc.pages.slice(Math.max(1, specialPageCount))) {
    const pn = findPageNumber(page);
    if (pn) allNums.push(pn);
  }

  // ── 4. Page numbers ARE present ───────────────────────────────────────────
  // Sample body pages starting well into the document (past front matter).
  const bodySampleStart = Math.max(specialPageCount + 3, 5);
  const bodyPages = doc.pages.slice(bodySampleStart, Math.min(bodySampleStart + 10, doc.pages.length));
  const bodyWithNumbers = bodyPages.filter((p) => findPageNumber(p) !== null);
  const numberPresenceRatio = bodyPages.length > 0 ? bodyWithNumbers.length / bodyPages.length : 1;

  results.push({
    id: 'pgnum-present-on-body',
    section: 'page-numbers',
    ruleName: 'Page Numbers Present on Body Pages',
    status:
      bodyPages.length === 0 ? 'manual'
      : numberPresenceRatio >= 0.75 ? 'passed'
      : 'failed',
    explanation:
      bodyPages.length === 0
        ? 'Not enough body pages to sample. Please verify page numbers are present.'
        : numberPresenceRatio >= 0.75
        ? `Page numbers detected on ${bodyWithNumbers.length}/${bodyPages.length} sampled body pages.`
        : `Page numbers found on only ${bodyWithNumbers.length}/${bodyPages.length} sampled body pages. Page numbers are required on all pages except the cover and copyright page.`,
    confidence: bodyPages.length > 0 ? 0.75 : 0,
    pages: bodyPages.slice(0, 3).map((p) => p.pageIndex + 1),
    highlights: [],
    ruleText: 'Page numbers are used.',
    suggestion: numberPresenceRatio < 0.75
      ? 'Add page numbers to all pages (except cover and copyright). In Word: Insert → Page Number → Bottom of Page → Plain Number 2 (centered).'
      : undefined,
  });

  // ── 5. Bottom-center placement ────────────────────────────────────────────
  const misplaced = allNums.filter((pn) => {
    const mid    = pn.x + pn.width / 2;
    const center = pn.pageWidth / 2;
    const isCenter = Math.abs(mid - center) <= pn.pageWidth * 0.15;
    const isBottom = pn.y < pn.pageHeight * 0.12;
    return !(isCenter && isBottom);
  });

  results.push({
    id: 'pgnum-placement',
    section: 'page-numbers',
    ruleName: 'Page Numbers at Bottom Center',
    status: misplaced.length === 0 ? 'passed' : misplaced.length <= 2 ? 'warning' : 'failed',
    explanation:
      misplaced.length === 0
        ? 'All detected page numbers appear at the bottom center.'
        : `${misplaced.length} page(s) have page numbers that may not be centered at the bottom (e.g., page ${misplaced[0].pageIndex + 1}).`,
    confidence: 0.75,
    pages: misplaced.slice(0, 5).map((p) => p.pageIndex + 1),
    highlights: misplaced.slice(0, 6).map((pn) => makeHL(pn, 'yellow', 'Check position')),
    ruleText: 'All page numbers are bottom center.',
    suggestion: misplaced.length > 0
      ? 'In Word: Insert → Page Number → Bottom of Page → Plain Number 2 (centered).'
      : undefined,
  });

  // ── 6. Front matter: lowercase Roman numerals ──────────────────────────────
  const firstArabicIdx = allNums.findIndex((pn) => ARABIC.test(pn.text));
  const frontNums = firstArabicIdx === -1 ? allNums : allNums.slice(0, firstArabicIdx);
  const nonRomanFront = frontNums.filter((pn) => !ROMAN.test(pn.text));

  results.push({
    id: 'pgnum-roman-front',
    section: 'page-numbers',
    ruleName: 'Front Matter: Lowercase Roman Numerals',
    status:
      frontNums.length === 0 ? 'manual'
      : nonRomanFront.length === 0 ? 'passed'
      : 'failed',
    explanation:
      frontNums.length === 0
        ? 'Could not identify front-matter page numbers. Please verify manually.'
        : nonRomanFront.length === 0
        ? 'Front-matter pages appear to use lowercase Roman numerals.'
        : `${nonRomanFront.length} front-matter page(s) use non-Roman-numeral numbers (e.g., "${nonRomanFront[0].text}").`,
    confidence: frontNums.length > 0 ? 0.75 : 0,
    pages: nonRomanFront.slice(0, 5).map((p) => p.pageIndex + 1),
    highlights: nonRomanFront.slice(0, 4).map((pn) => makeHL(pn, 'red', 'Should be Roman numeral')),
    ruleText:
      'All front materials after the abstract but before chapter 1 are numbered with lower case Roman numerals (e.g., iii).',
    suggestion: nonRomanFront.length > 0
      ? 'In Word: Insert → Page Number → Format Page Numbers → Number format: i, ii, iii… Set the Abstract section to start at "iii".'
      : undefined,
  });

  // ── 7. Abstract starts at page iii ────────────────────────────────────────
  const abstractPageIdx = findPageIndexByText(doc, /^\s*abstract\s*$/i);
  let abstractPgNum: PageNumberInfo | null = null;
  if (abstractPageIdx !== -1) {
    abstractPgNum = findPageNumber(doc.pages[abstractPageIdx]);
  }

  const abstractIsIII = abstractPgNum?.text.toLowerCase() === 'iii';

  results.push({
    id: 'pgnum-abstract-iii',
    section: 'page-numbers',
    ruleName: 'Abstract Starts at Page iii',
    status: !abstractPgNum ? 'manual' : abstractIsIII ? 'passed' : 'warning',
    explanation:
      !abstractPgNum
        ? 'Could not locate the Abstract page number. Please verify it is labeled "iii".'
        : abstractIsIII
        ? 'The Abstract page number is "iii" as required.'
        : `The Abstract page number appears to be "${abstractPgNum.text}" instead of "iii".`,
    confidence: abstractPgNum ? 0.78 : 0,
    pages: abstractPgNum ? [abstractPgNum.pageIndex + 1] : [],
    highlights: abstractPgNum && !abstractIsIII
      ? [makeHL(abstractPgNum, 'yellow', 'Should be "iii"')]
      : [],
    ruleText: 'Abstract starts on page iii.',
    suggestion: !abstractIsIII && abstractPgNum
      ? 'In Word: place cursor in the Abstract section → Insert → Page Number → Format Page Numbers → Start at: iii.'
      : undefined,
  });

  // ── 8. Main text: Arabic numerals starting at 1 ───────────────────────────
  const arabicNums = allNums.filter((pn) => ARABIC.test(pn.text));
  const firstArabicVal = arabicNums.length > 0 ? parseInt(arabicNums[0].text, 10) : null;

  results.push({
    id: 'pgnum-arabic-main',
    section: 'page-numbers',
    ruleName: 'Main Text: Arabic Numerals Starting at 1',
    status:
      arabicNums.length === 0 ? 'warning'
      : firstArabicVal === 1 ? 'passed'
      : 'failed',
    explanation:
      arabicNums.length === 0
        ? 'No Arabic page numbers detected in the main text.'
        : firstArabicVal === 1
        ? `Main text begins with Arabic page "1" on document page ${arabicNums[0].pageIndex + 1}.`
        : `First Arabic page number found is "${arabicNums[0].text}" (page ${arabicNums[0].pageIndex + 1}). The main text must start at "1".`,
    confidence: arabicNums.length > 0 ? 0.82 : 0.3,
    pages: arabicNums.length > 0 ? [arabicNums[0].pageIndex + 1] : [],
    highlights:
      arabicNums.length > 0 && firstArabicVal !== 1
        ? [makeHL(arabicNums[0], 'red', 'Should start at 1')]
        : [],
    ruleText:
      'Arabic Numerals are used starting on the first page of the first chapter or section. The first page begins with 1.',
    suggestion:
      firstArabicVal !== 1 && arabicNums.length > 0
        ? 'Set page numbering in the main body section to Arabic numerals starting at 1. In Word: place cursor in Chapter 1 → Insert → Page Number → Format Page Numbers → Start at: 1.'
        : undefined,
  });

  // ── 9. No blank pages ─────────────────────────────────────────────────────
  const blankPages = doc.pages.filter(
    (p) => p.textItems.filter((t) => t.text.trim().length > 0).length === 0
  );

  results.push({
    id: 'pgnum-no-blank-pages',
    section: 'page-numbers',
    ruleName: 'No Blank Pages',
    status: blankPages.length === 0 ? 'passed' : 'failed',
    explanation:
      blankPages.length === 0
        ? 'No blank pages detected in the document.'
        : `${blankPages.length} blank page(s) detected at document page(s): ${blankPages.slice(0, 8).map((p) => p.pageIndex + 1).join(', ')}${blankPages.length > 8 ? '…' : ''}. Blank pages are not permitted.`,
    confidence: 0.80,
    pages: blankPages.slice(0, 8).map((p) => p.pageIndex + 1),
    highlights: [],
    ruleText: 'No blank pages found in the document.',
    suggestion:
      blankPages.length > 0
        ? 'Delete all blank pages from the document. In Word: position cursor on the blank page and use Ctrl+Shift+End to select to end, then delete, or turn on "Show Formatting Marks" (¶) to find and remove extra page breaks.'
        : undefined,
  });

  return results;
}
