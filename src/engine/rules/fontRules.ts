/**
 * fontRules.ts – Font consistency checks.
 *
 * Official checklist items:
 *  ✓ Font style consistent throughout document (only one font)
 *  ✓ Font size consistent throughout document text
 *  ✓ Chapter titles and headings are the same size, font, justification, and style
 *
 * NOTE: The official checklist requires ONE font family throughout. Two
 * families is a violation unless the second is clearly restricted to a
 * specific, justified use (e.g., code blocks). We flag as warning when
 * more than one significant family is detected.
 *
 * PDF internal font names are internal identifiers (e.g., "ABCDEF+TimesNewRoman-Bold").
 * We normalize them to extract the base family for comparison.
 */

import type { CheckResult, DocumentData, DocumentOptions } from '../../types';

/** Strip PDF subset prefix (e.g. "ABCDEF+") and normalize variant suffixes. */
function normalizeFontFamily(raw: string): string {
  return raw
    .replace(/^[A-Z]{6}\+/, '')                     // remove subset prefix like "ABCDEF+"
    .replace(/_f\d+$/i, '')                          // collapse pdfjs internal IDs: "g_d1_f3" → "g_d1"
    .replace(/[-,](Bold|Italic|BoldItalic|Regular|Roman|Medium|Light|Black|Oblique|Narrow|Wide|Condensed|Semibold|Heavy|Thin).*/i, '')
    .toLowerCase()
    .trim();
}

/** Count character-weighted font-family occurrences across body pages. */
function countFontFamilies(doc: DocumentData): Map<string, number> {
  const counts = new Map<string, number>();
  const bodyPages = doc.pages.slice(Math.min(5, doc.totalPages - 1));

  for (const page of bodyPages) {
    for (const item of page.textItems) {
      if (item.text.trim().length < 2) continue;
      const family = normalizeFontFamily(item.fontName);
      if (!family || family === 'unknown') continue;
      counts.set(family, (counts.get(family) ?? 0) + item.text.length);
    }
  }
  return counts;
}

export function checkFontRules(doc: DocumentData, _options: DocumentOptions): CheckResult[] {
  const results: CheckResult[] = [];

  if (doc.totalPages < 3) {
    return [{
      id: 'font-insufficient-data',
      section: 'font',
      ruleName: 'Font Check',
      status: 'manual',
      explanation: 'Not enough pages for font analysis. Please verify font consistency manually.',
      confidence: 0,
      pages: [],
      highlights: [],
      ruleText: 'Font style consistent throughout document (only one font).',
    }];
  }

  const fontCounts = countFontFamilies(doc);

  if (fontCounts.size === 0) {
    results.push({
      id: 'font-no-text',
      section: 'font',
      ruleName: 'Font Family Consistency',
      status: 'manual',
      explanation:
        'No embedded text found. The PDF may be scanned/image-based. Font checks require embedded text. Please verify font consistency manually.',
      confidence: 0,
      pages: [],
      highlights: [],
      ruleText: 'Font style consistent throughout document (only one font).',
    });
    return results;
  }

  // Sort by usage (most-used first)
  const sorted = [...fontCounts.entries()].sort((a, b) => b[1] - a[1]);
  const totalChars = sorted.reduce((s, [, v]) => s + v, 0);
  const topFamily  = sorted[0][0];
  const topShare   = sorted[0][1] / totalChars;

  // "Significant" = more than 3% of total character usage
  const significant = sorted.filter(([, v]) => v / totalChars > 0.03);

  // ── 1. Font family consistency (one font required) ─────────────────────────
  // Official rule: "only one font, i.e. Times New Roman, Garamond, Arial, etc."
  // We treat 1 significant family as pass, 2 as warning (could be heading vs body),
  // 3+ as failed.
  const familyStatus: CheckResult['status'] =
    significant.length === 1 ? 'passed'
    : significant.length === 2 ? 'warning'
    : 'failed';

  results.push({
    id: 'font-family-consistency',
    section: 'font',
    ruleName: 'One Font Family Throughout',
    status: familyStatus,
    explanation:
      significant.length === 1
        ? `Single font family detected: "${topFamily}" (~${Math.round(topShare * 100)}% of body text). ✓`
        : significant.length === 2
        ? `Two font families detected with significant usage: "${significant[0][0]}" (${Math.round(significant[0][1] / totalChars * 100)}%) and "${significant[1][0]}" (${Math.round(significant[1][1] / totalChars * 100)}%). The UNLV checklist requires only one font. If the second font appears only in code blocks or figures, this may be acceptable — verify manually.`
        : `${significant.length} font families detected with significant usage: ${significant.slice(0, 4).map(([f]) => `"${f}"`).join(', ')}. The UNLV checklist requires only one consistent font family throughout.`,
    confidence: 0.72,
    pages: [],
    highlights: [],
    ruleText:
      'Font style consistent throughout document (only one font, e.g., Times New Roman, Garamond, Arial, etc.).',
    suggestion:
      significant.length > 1
        ? `Select all body text (Ctrl+A) and apply a single font family. Dominant font detected: "${topFamily}". Remove any secondary fonts unless they are limited to code samples or figures.`
        : undefined,
  });

  // ── 2. Font size consistency ───────────────────────────────────────────────
  // Collect body-text font sizes (8–16 pt range = normal body; exclude headings > 16)
  const bodyFontSizes: number[] = [];
  const bodyPages = doc.pages.slice(Math.min(5, doc.totalPages - 1));

  for (const page of bodyPages) {
    for (const item of page.textItems) {
      if (item.text.trim().length < 4) continue;
      const sz = Math.round(item.fontSize);
      if (sz >= 8 && sz <= 16) bodyFontSizes.push(sz);
    }
  }

  const sizeCounts = new Map<number, number>();
  for (const sz of bodyFontSizes) sizeCounts.set(sz, (sizeCounts.get(sz) ?? 0) + 1);

  const sortedSizes = [...sizeCounts.entries()].sort((a, b) => b[1] - a[1]);
  const modalSize   = sortedSizes.length > 0 ? sortedSizes[0][0] : null;
  const modalPct    = modalSize !== null
    ? Math.round((sortedSizes[0][1] / bodyFontSizes.length) * 100)
    : 0;
  const sizeOk = modalSize !== null && modalSize >= 10 && modalSize <= 12;

  results.push({
    id: 'font-size-body',
    section: 'font',
    ruleName: 'Body Font Size Consistent (10–12 pt)',
    status: modalSize === null ? 'manual' : sizeOk ? 'passed' : 'warning',
    explanation:
      modalSize === null
        ? 'Could not determine body font size. Please verify it is between 10 and 12 pt.'
        : sizeOk
        ? `Most common body font size is ${modalSize} pt (${modalPct}% of text items). This is within the acceptable 10–12 pt range.`
        : `Most common body font size detected is ${modalSize} pt. UNLV requires body text between 10 and 12 pt. The font size must be consistent throughout.`,
    confidence: modalSize !== null ? 0.74 : 0,
    pages: [],
    highlights: [],
    ruleText: 'Font size consistent throughout document text.',
    suggestion:
      !sizeOk && modalSize !== null
        ? `Set all body text to 12 pt (or a consistent size within 10–12 pt). In Word: Ctrl+A → set font size to 12. Currently dominant size: ${modalSize} pt.`
        : undefined,
  });

  // ── 3. Chapter titles and headings consistent (size, font, justification, style) ─
  // Headings = text items with fontSize significantly larger than the modal body size
  const headingItems: Array<{ fontSize: number; fontName: string; text: string }> = [];
  if (modalSize !== null) {
    for (const page of bodyPages) {
      for (const item of page.textItems) {
        if (item.fontSize > modalSize * 1.2 && item.text.trim().length > 2) {
          headingItems.push({
            fontSize: Math.round(item.fontSize),
            fontName: normalizeFontFamily(item.fontName),
            text: item.text.trim(),
          });
        }
      }
    }
  }

  // Check size variation
  const headingSizes  = [...new Set(headingItems.map((h) => h.fontSize))];
  const headingFonts  = [...new Set(headingItems.map((h) => h.fontName))];

  // Allow up to 3 distinct heading sizes (H1, H2, H3) — more suggests inconsistency
  const headingSizeOk = headingSizes.length <= 4;
  // Headings should use the same font family (1 expected, possibly 2 for heading vs body)
  const headingFontOk = headingFonts.length <= 2;

  const headingStatus: CheckResult['status'] =
    headingItems.length === 0 ? 'manual'
    : headingSizeOk && headingFontOk ? 'passed'
    : 'warning';

  results.push({
    id: 'font-heading-consistency',
    section: 'font',
    ruleName: 'Chapter Titles & Headings Consistent',
    status: headingStatus,
    explanation:
      headingItems.length === 0
        ? 'No clear heading text detected for font analysis. Please verify manually.'
        : headingStatus === 'passed'
        ? `${headingSizes.length} distinct heading font size(s) and ${headingFonts.length} font family(ies) detected — consistent with a standard heading hierarchy.`
        : [
            !headingSizeOk ? `${headingSizes.length} distinct heading sizes found: [${headingSizes.join(', ')}pt].` : '',
            !headingFontOk ? `${headingFonts.length} heading font families found: ${headingFonts.map((f) => `"${f}"`).join(', ')}.` : '',
          ].filter(Boolean).join(' ') + ' Excessive variation may indicate inconsistent heading styles.',
    confidence: headingItems.length > 5 ? 0.67 : 0.40,
    pages: [],
    highlights: [],
    ruleText:
      'Chapter titles and headings are the same size, font, justification, and style.',
    suggestion:
      headingStatus === 'warning'
        ? 'Apply Word\'s built-in "Heading 1", "Heading 2", "Heading 3" styles consistently to all chapter titles and subheadings. This ensures uniform size, font, and justification throughout.'
        : undefined,
  });

  // ── 4. Heading justification/alignment ────────────────────────────────────
  // Cannot determine text justification from pdfjs text positions alone —
  // mark as manual.
  results.push({
    id: 'font-heading-justification',
    section: 'font',
    ruleName: 'Heading Justification Consistent',
    status: 'manual',
    explanation:
      'Text justification (left, center, right) cannot be reliably determined from PDF text extraction. Please manually verify that all chapter titles and section headings use the same alignment throughout the document.',
    confidence: 0,
    pages: [],
    highlights: [],
    ruleText:
      'Chapter titles and headings are the same size, font, justification, and style.',
    suggestion:
      'Select each chapter heading and verify it uses the same alignment (typically centered or left-aligned). Using Word\'s "Heading" styles will enforce this automatically.',
  });

  return results;
}
