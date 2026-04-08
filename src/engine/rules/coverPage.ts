/**
 * coverPage.ts – UNLV Cover Page formatting checks.
 *
 * Official checklist items covered:
 *  ✓ Cover page included
 *  ✓ Page is not numbered
 *  ✓ Title is in all CAPS
 *  ✓ Text centered on the page
 *  ✓ UNLV listed as "University of Nevada, Las Vegas"
 *  ✓ "The Graduate College" present
 *  ✓ Title followed by "By" and student name
 *  ✓ "partial fulfillment" statement present
 *  ✓ Date is December, May, or August (graduation months)
 *  ~ 1" margins on cover (margin check runs globally in margins.ts)
 *  M  Font same as rest of document
 *  M  Cover page is not bolded
 *  M  Non-title sections are single-spaced
 *  M  Title inverted triangle if multi-line
 *  M  Previous degrees listed under name
 *  M  Correct degree/department/school names
 *  M  University of Nevada, Las Vegas and date are grouped together
 *  M  Each section separated by at least one blank line
 *  M  Spelling of title (manual review required)
 *
 * (✓ = automated heuristic, M = marked manual, ~ = covered elsewhere)
 */

import type { CheckResult, DocumentData, DocumentOptions, Highlight, TextItemData } from '../../types';

function normY(y: number, h: number, pageH: number): number {
  return (pageH - y - h) / pageH;
}
function normX(x: number, pageW: number): number { return x / pageW; }

function makeHL(item: TextItemData, pW: number, pH: number, color: 'red' | 'yellow' | 'green', label: string): Highlight {
  return {
    pageIndex: 0,
    x: normX(item.x, pW),
    y: normY(item.y, item.height, pH),
    width: Math.max(item.width / pW, 0.05),
    height: Math.max(item.height / pH, 0.015),
    color,
    label,
  };
}

export function checkCoverPage(doc: DocumentData, options: DocumentOptions): CheckResult[] {
  const results: CheckResult[] = [];
  if (doc.pages.length === 0) return results;

  // If the user confirmed there is no cover page, skip all cover-page checks.
  if (!options.hasCoverPage) {
    results.push({
      id: 'cover-not-applicable',
      section: 'cover-page',
      ruleName: 'Cover Page',
      status: 'manual',
      explanation: 'You indicated this document does not have a separate cover page. Cover page checks are skipped. Please verify manually if a cover page is required.',
      confidence: 0,
      pages: [],
      highlights: [],
      ruleText: 'Cover page included.',
    });
    return results;
  }

  const page = doc.pages[0];
  const { width: W, height: H, textItems } = page;
  const fullText = textItems.map((t) => t.text).join(' ');
  const fullLower = fullText.toLowerCase();

  // ── 1. Cover page exists ──────────────────────────────────────────────────
  results.push({
    id: 'cover-exists',
    section: 'cover-page',
    ruleName: 'Cover Page Present',
    status: 'passed',
    explanation: 'A first page was found in the document.',
    confidence: 1.0,
    pages: [1],
    highlights: [],
    ruleText: 'Cover page included.',
  });

  // ── 2. No page number on cover ────────────────────────────────────────────
  const bottomLimit = H * 0.12;
  const pgNumPattern = /^\s*\d{1,4}\s*$|^\s*[ivxlcdmIVXLCDM]{1,6}\s*$/;
  const pageNumCandidates = textItems.filter(
    (t) => t.y < bottomLimit && pgNumPattern.test(t.text)
  );

  results.push({
    id: 'cover-no-page-number',
    section: 'cover-page',
    ruleName: 'No Page Number on Cover',
    status: pageNumCandidates.length > 0 ? 'failed' : 'passed',
    explanation:
      pageNumCandidates.length > 0
        ? `"${pageNumCandidates[0].text.trim()}" detected near the bottom of the cover page. The cover page must not display a page number.`
        : 'No page number detected on the cover page.',
    confidence: 0.85,
    pages: [1],
    highlights: pageNumCandidates.map((t) => makeHL(t, W, H, 'red', 'Remove page number')),
    ruleText: 'Page is not numbered.',
    suggestion:
      pageNumCandidates.length > 0
        ? 'In Word: Insert → Header & Footer → check "Different First Page", then delete the page number from the first-page footer.'
        : undefined,
  });

  // ── 3. Title in ALL CAPS ──────────────────────────────────────────────────
  const maxFontSize = Math.max(...textItems.map((t) => t.fontSize), 0);
  const titleItems = textItems.filter(
    (t) => t.y > H * 0.35 && t.fontSize >= maxFontSize * 0.55 && /[a-zA-Z]/.test(t.text)
  );
  const nonCapsItems = titleItems.filter((t) => {
    const s = t.text.trim();
    return s.length > 2 && s !== s.toUpperCase();
  });
  const titleStatus =
    titleItems.length === 0 ? 'manual' : nonCapsItems.length === 0 ? 'passed' : 'failed';

  results.push({
    id: 'cover-title-all-caps',
    section: 'cover-page',
    ruleName: 'Title in ALL CAPS',
    status: titleStatus,
    explanation:
      titleStatus === 'manual'
        ? 'Could not identify a clear title block. Please verify the title is in ALL CAPS manually.'
        : titleStatus === 'passed'
        ? 'The prominent title text appears to be in all capital letters.'
        : `${nonCapsItems.length} title segment(s) contain lowercase letters. The title must be in ALL CAPS on the cover page.`,
    confidence: titleItems.length > 0 ? 0.75 : 0.3,
    pages: [1],
    highlights: nonCapsItems.map((t) => makeHL(t, W, H, 'red', 'Not ALL CAPS')),
    ruleText: 'Title is in all CAPS.',
    suggestion:
      titleStatus === 'failed'
        ? 'Select the title text and apply ALL CAPS (Format → Font → All Caps, or Ctrl+Shift+A in Word).'
        : undefined,
  });

  // ── 4. Text centered on page ──────────────────────────────────────────────
  const centerX = W / 2;
  const meaningful = textItems.filter((t) => t.text.trim().length > 3 && t.width > 0);
  const offCenter = meaningful.filter((t) => Math.abs((t.x + t.width / 2) - centerX) > W * 0.18);
  const centeredRatio = meaningful.length > 0 ? 1 - offCenter.length / meaningful.length : 1;

  results.push({
    id: 'cover-text-centered',
    section: 'cover-page',
    ruleName: 'Cover Page Text Centered',
    status: centeredRatio >= 0.70 ? 'passed' : 'warning',
    explanation:
      centeredRatio >= 0.70
        ? `${Math.round(centeredRatio * 100)}% of cover text appears horizontally centered.`
        : `Only ${Math.round(centeredRatio * 100)}% of text items appear centered. All cover page text must be centered.`,
    confidence: 0.65,
    pages: [1],
    highlights: [],
    ruleText: 'Text centered on the page.',
    suggestion:
      centeredRatio < 0.70
        ? 'Select all text on the cover page (Ctrl+A) and apply Center alignment (Ctrl+E).'
        : undefined,
  });

  // ── 5. "By" keyword followed by student name ──────────────────────────────
  const hasByKeyword = textItems.some((t) => /^\s*by\s*$/i.test(t.text));

  results.push({
    id: 'cover-by-keyword',
    section: 'cover-page',
    ruleName: '"By" Before Student Name',
    status: hasByKeyword ? 'passed' : 'warning',
    explanation: hasByKeyword
      ? 'The word "By" was detected on the cover page, indicating the required format is present.'
      : 'The word "By" was not detected on the cover page. The title must be followed by "By" on the next line, then the student\'s legal name on the line after that.',
    confidence: 0.75,
    pages: [1],
    highlights: [],
    ruleText: 'Title is followed by "By" on the next line and the student\'s legal name on the next.',
    suggestion: !hasByKeyword
      ? 'Add the word "By" on a separate line between the title and your name, following the UNLV cover page template.'
      : undefined,
  });

  // ── 6. "The Graduate College" present ────────────────────────────────────
  const hasGradCollege = fullLower.includes('the graduate college');

  results.push({
    id: 'cover-graduate-college',
    section: 'cover-page',
    ruleName: '"The Graduate College" Listed',
    status: hasGradCollege ? 'passed' : 'failed',
    explanation: hasGradCollege
      ? '"The Graduate College" text was detected on the cover page.'
      : '"The Graduate College" was not found on the cover page. It must appear below the Department and School/College name.',
    confidence: 0.85,
    pages: [1],
    highlights: [],
    ruleText: '"The Graduate College" listed under College/School name. Department, School/College, and The Graduate College are formatted as a single block of text.',
    suggestion: !hasGradCollege
      ? 'Add "The Graduate College" below your department and school/college name on the cover page. Download the official UNLV cover page template for the correct format.'
      : undefined,
  });

  // ── 7. "University of Nevada, Las Vegas" ─────────────────────────────────
  const hasUnlvFull =
    fullLower.includes('university of nevada, las vegas') ||
    fullLower.includes('university of nevada las vegas');

  results.push({
    id: 'cover-unlv-name',
    section: 'cover-page',
    ruleName: 'University Name: "University of Nevada, Las Vegas"',
    status: hasUnlvFull ? 'passed' : 'warning',
    explanation: hasUnlvFull
      ? '"University of Nevada, Las Vegas" detected on the cover page.'
      : 'The full university name "University of Nevada, Las Vegas" was not clearly detected. The checklist requires this exact name (not the abbreviation "UNLV").',
    confidence: 0.80,
    pages: [1],
    highlights: [],
    ruleText: 'UNLV is listed as "University of Nevada, Las Vegas".',
    suggestion: !hasUnlvFull
      ? 'Spell out the full university name "University of Nevada, Las Vegas" on the cover page rather than using the abbreviation "UNLV".'
      : undefined,
  });

  // ── 8. Graduation date is December, May, or August ───────────────────────
  const GRAD_MONTHS = ['december', 'may', 'august'];
  const hasGradMonth = GRAD_MONTHS.some((m) => fullLower.includes(m));
  // Also look for a 4-digit year
  const hasYear = /\b(20\d{2})\b/.test(fullText);

  results.push({
    id: 'cover-grad-date',
    section: 'cover-page',
    ruleName: 'Graduation Date (Month & Year)',
    status: hasGradMonth && hasYear ? 'passed' : hasYear ? 'warning' : 'warning',
    explanation:
      hasGradMonth && hasYear
        ? `Graduation month (one of: December, May, August) and year detected on the cover page.`
        : !hasGradMonth
        ? `No graduation month (December, May, or August) detected. The date must reflect the last month of the semester of official graduation.`
        : `A year was detected but the graduation month (December, May, or August) was not found.`,
    confidence: 0.72,
    pages: [1],
    highlights: [],
    ruleText:
      'Date is listed as the last month of the semester of official graduation (December, May, or August) with the correct year.',
    suggestion:
      !hasGradMonth
        ? 'Set the cover page date to the last month of your graduation semester: "December YYYY", "May YYYY", or "August YYYY".'
        : undefined,
  });

  // ── 9. "Partial fulfillment" statement ────────────────────────────────────
  const hasPartialFulfillment =
    fullLower.includes('partial fulfillment') || fullLower.includes('requirements for the');

  results.push({
    id: 'cover-partial-fulfillment',
    section: 'cover-page',
    ruleName: 'Partial Fulfillment Statement',
    status: hasPartialFulfillment ? 'passed' : 'warning',
    explanation: hasPartialFulfillment
      ? 'Partial fulfillment / degree requirements statement detected on the cover page.'
      : 'The required "submitted in partial fulfillment of the requirements for the" statement was not detected on the cover page.',
    confidence: 0.75,
    pages: [1],
    highlights: [],
    ruleText:
      'The text "A <degree> submitted in partial fulfillment of the requirements for the" must be present, split into two lines between "fulfillment" and "of".',
    suggestion: !hasPartialFulfillment
      ? 'Add the required submission statement from the UNLV cover page template: "A thesis/dissertation submitted in partial fulfillment of the requirements for the".'
      : undefined,
  });

  // ── 10. Manual items (cannot auto-verify) ─────────────────────────────────
  const manualItems: Array<{ id: string; ruleName: string; ruleText: string; suggestion?: string }> = [
    {
      id: 'cover-font-matches-body',
      ruleName: 'Cover Page Font Matches Document',
      ruleText: 'Text is the same font style and size as the rest of the document.',
      suggestion: 'Confirm that the font family and size on the cover page match your body text (typically Times New Roman or Arial, 12 pt).',
    },
    {
      id: 'cover-not-bolded',
      ruleName: 'Cover Page Text Not Bolded',
      ruleText: 'Cover Page is not bolded.',
      suggestion: 'Select all cover page text and remove bold formatting (Ctrl+B to toggle off).',
    },
    {
      id: 'cover-non-title-single-spaced',
      ruleName: 'Non-Title Sections Single-Spaced on Cover',
      ruleText: 'All sections besides the title are single-spaced.',
      suggestion: 'Select non-title text on the cover page and set line spacing to 1.0 (single). The title itself should be double-spaced if it spans more than one line.',
    },
    {
      id: 'cover-title-inverted-triangle',
      ruleName: 'Multi-line Title: Inverted Triangle Shape',
      ruleText: 'If title is more than one line, it is an inverted triangle ▼ (each successive line is shorter than the one above).',
      suggestion: 'If your title spans multiple lines, manually adjust line breaks so each line is shorter than the one above it, forming an inverted triangle shape.',
    },
    {
      id: 'cover-degrees-listed',
      ruleName: 'Previous Degrees Listed Under Name',
      ruleText: 'Previous degrees listed under name (e.g., "B.S., University of Nevada, Las Vegas, 2020").',
      suggestion: 'List your previous degrees below your name on the cover page, using the format: Degree abbreviation, Institution, Year.',
    },
    {
      id: 'cover-correct-degree',
      ruleName: 'Correct Degree Title',
      ruleText: 'Correct degree title listed (e.g., "Doctor of Philosophy in…" or "Master of Science in…").',
      suggestion: 'Verify the degree title on your cover page matches exactly what is listed in your degree-granting program.',
    },
    {
      id: 'cover-dept-school-block',
      ruleName: 'Department/School/Graduate College as Single Block',
      ruleText: 'Department, School/College, and The Graduate College are formatted as a single block of text.',
      suggestion: 'Group your department, school/college, and "The Graduate College" as adjacent, centered lines without extra paragraph breaks between them.',
    },
    {
      id: 'cover-title-spelling',
      ruleName: 'Title Spelling Verified',
      ruleText: 'Copy/paste document title into Word to check for spelling errors.',
      suggestion: 'Copy the title text and paste it into a spell-checker or Word document to catch any typographical errors before submission.',
    },
  ];

  for (const item of manualItems) {
    results.push({
      id: item.id,
      section: 'cover-page',
      ruleName: item.ruleName,
      status: 'manual',
      explanation: `Cannot be verified automatically. Please check manually: ${item.ruleText}`,
      confidence: 0,
      pages: [1],
      highlights: [],
      ruleText: item.ruleText,
      suggestion: item.suggestion,
    });
  }

  return results;
}
