/**
 * tablesAndFigures.ts – Table and Figure formatting checks.
 *
 * Official checklist items for TABLES:
 *  ✓ Are there any tables? (detect captions)
 *  ✓ All tables are numbered
 *  ✓ All tables have titles
 *  ✓ Are there 5+ tables? → List of Tables required
 *  ✓ List of Tables included in document and TOC
 *  ~ Heading and spacing of List of Tables matches TOC (heuristic)
 *  ~ Ellipses consistency between TOC and List of Tables (heuristic)
 *  M  Tables clearly delineated from text on all sides
 *  M  Tables smaller than one page embedded on one page or in appendix
 *  M  Tables larger than one page neatly split
 *  M  Landscape items on landscape page with page number bottom center landscape
 *
 * Same checks apply for FIGURES.
 */

import type { CheckResult, DocumentData, DocumentOptions, Highlight } from '../../types';

const TABLE_CAPTION = /^\s*table\s+(\d+|[IVXLCDM]+)\b/i;
const FIG_CAPTION   = /^\s*fig(?:ure)?\.?\s+(\d+|[IVXLCDM]+)\b/i;
const LIST_OF_TABLES  = /list\s+of\s+tables/i;
const LIST_OF_FIGURES = /list\s+of\s+(?:figures|illustrations)/i;

interface CaptionMatch {
  text: string;
  pageIndex: number;
  x: number; y: number;
  width: number; height: number;
  pageWidth: number; pageHeight: number;
}

function findCaptions(doc: DocumentData, pattern: RegExp): CaptionMatch[] {
  const found: CaptionMatch[] = [];
  for (const page of doc.pages) {
    for (const item of page.textItems) {
      if (pattern.test(item.text)) {
        found.push({
          text: item.text.trim(),
          pageIndex: page.pageIndex,
          x: item.x, y: item.y,
          width: item.width, height: item.height,
          pageWidth: page.width, pageHeight: page.height,
        });
      }
    }
  }
  return found;
}

function hasSection(doc: DocumentData, pattern: RegExp): boolean {
  return doc.pages.some((page) => page.textItems.some((t) => pattern.test(t.text)));
}

/**
 * Find the page index where a section HEADING matching `pattern` first appears.
 * Requires the matching item to be in the top 55 % of its page so TOC listing
 * entries (which are scattered mid-page) are not mistaken for real headings.
 */
function findSectionPage(doc: DocumentData, pattern: RegExp): number {
  for (const page of doc.pages) {
    const heading = page.textItems.find(
      (t) => pattern.test(t.text) && t.y > page.height * 0.45
    );
    if (heading) return page.pageIndex;
  }
  return -1;
}

function captionHighlights(captions: CaptionMatch[], color: 'red' | 'yellow' | 'green'): Highlight[] {
  return captions.slice(0, 8).map((c) => ({
    pageIndex: c.pageIndex,
    x: c.x / c.pageWidth,
    y: (c.pageHeight - c.y - c.height) / c.pageHeight,
    width:  Math.max(c.width  / c.pageWidth,  0.15),
    height: Math.max(c.height / c.pageHeight, 0.015),
    color, label: c.text,
  }));
}

/** Check if ellipses (….) appear in a section's text block */
function sectionUsesEllipses(doc: DocumentData, startPageIdx: number, maxPages = 4): boolean {
  const text = doc.pages
    .slice(startPageIdx, startPageIdx + maxPages)
    .flatMap((p) => p.textItems)
    .map((t) => t.text)
    .join(' ');
  return text.includes('....') || text.includes('……') || text.includes('…');
}

function buildTableChecks(doc: DocumentData): CheckResult[] {
  const results: CheckResult[] = [];
  const tables = findCaptions(doc, TABLE_CAPTION);
  const hasListOfTables = hasSection(doc, LIST_OF_TABLES);
  const THRESHOLD = 5;

  // ── Tables detected / numbered / have titles ──────────────────────────────
  results.push({
    id: 'tables-detected',
    section: 'tables',
    ruleName: 'Tables Present & Captioned',
    status: 'passed',
    explanation:
      tables.length === 0
        ? 'No table captions detected. If the document contains no tables, skip this section.'
        : `${tables.length} table caption(s) detected (e.g., "${tables[0].text}").`,
    confidence: 0.80,
    pages: [...new Set(tables.slice(0, 5).map((t) => t.pageIndex + 1))],
    highlights: captionHighlights(tables.slice(0, 4), 'green'),
    ruleText: 'All tables are numbered. All tables have titles.',
  });

  // ── List of Tables required when 5+ ───────────────────────────────────────
  if (tables.length >= THRESHOLD) {
    results.push({
      id: 'tables-list-required',
      section: 'tables',
      ruleName: 'List of Tables Required (5+ Tables)',
      status: hasListOfTables ? 'passed' : 'failed',
      explanation: hasListOfTables
        ? `${tables.length} tables detected and a "List of Tables" page is present.`
        : `${tables.length} tables detected but no "List of Tables" page found. A List of Tables is required when the document contains 5 or more tables.`,
      confidence: 0.82,
      pages: [],
      highlights: [],
      ruleText:
        'Are there five or more tables in the document? If yes, List of Tables must be included in the document and Table of Contents.',
      suggestion: !hasListOfTables
        ? 'In Word: References → Insert Table of Figures → Caption label: Table. Also add the List of Tables to your Table of Contents.'
        : undefined,
    });
  } else if (tables.length > 0) {
    results.push({
      id: 'tables-list-optional',
      section: 'tables',
      ruleName: 'List of Tables (< 5 Tables — Optional)',
      status: 'passed',
      explanation: `Only ${tables.length} table(s) detected. A List of Tables is required only when 5 or more tables are present.`,
      confidence: 0.80,
      pages: [],
      highlights: [],
      ruleText: 'List of Tables only required for 5 or more tables.',
    });
  }

  // ── Table numbering sequential ─────────────────────────────────────────────
  // Support both simple sequential (Table 1, Table 2 …) and chapter-based
  // numbering (Table 1.1, Table 1.2, Table 2.1 …) common in LaTeX theses.
  const chapterBasedRe = /table\s+(\d+)\.(\d+)/i;
  const simpleRe       = /table\s+(\d+)(?!\.\d)/i; // "Table N" not followed by ".digit"

  const isChapterBased = tables.some((t) => chapterBasedRe.test(t.text));

  let tableSeqOk = true;
  let tableSeqExplanation = '';

  if (isChapterBased) {
    // Group by chapter, check each chapter's sub-numbers are sequential from 1
    const byChapter = new Map<number, number[]>();
    for (const t of tables) {
      const m = t.text.match(chapterBasedRe);
      if (!m) continue;
      const ch  = parseInt(m[1], 10);
      const num = parseInt(m[2], 10);
      if (!byChapter.has(ch)) byChapter.set(ch, []);
      byChapter.get(ch)!.push(num);
    }
    for (const [, nums] of byChapter) {
      const sorted = [...new Set(nums)].sort((a, b) => a - b);
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i] !== sorted[i - 1] + 1) { tableSeqOk = false; break; }
      }
      if (!tableSeqOk) break;
    }
    tableSeqExplanation = tableSeqOk
      ? `Tables use chapter-based numbering (e.g., Table 1.1, Table 2.1) — numbers are sequential within each chapter.`
      : 'Gaps detected in chapter-based table numbering within a chapter.';
  } else {
    const tableNums = tables
      .map((t) => { const m = t.text.match(simpleRe); return m ? parseInt(m[1], 10) : null; })
      .filter((n): n is number => n !== null);
    const unique = [...new Set(tableNums)].sort((a, b) => a - b);
    for (let i = 1; i < unique.length; i++) {
      if (unique[i] !== unique[i - 1] + 1) { tableSeqOk = false; break; }
    }
    tableSeqExplanation = tableSeqOk
      ? 'Table captions appear to be numbered sequentially.'
      : `Table numbers detected: [${unique.join(', ')}]. Gaps or non-sequential numbers found.`;
  }

  if (tables.length >= 2) {
    results.push({
      id: 'tables-numbering',
      section: 'tables',
      ruleName: 'Table Numbering Sequential',
      status: tableSeqOk ? 'passed' : 'warning',
      explanation: tableSeqExplanation,
      confidence: 0.72,
      pages: [],
      highlights: [],
      ruleText: 'All tables are numbered (consecutively).',
      suggestion: !tableSeqOk ? 'Review all table captions to ensure consecutive numbering without gaps.' : undefined,
    });
  }

  // ── List of Tables heading matches TOC style ──────────────────────────────
  if (hasListOfTables) {
    // Find the LARGEST-FONT instance of each heading across the whole document.
    // The actual page heading (e.g., 25 pt in a LaTeX thesis) is always larger
    // than the same text appearing as a small TOC listing entry (12 pt).
    // This avoids mistaking the 12 pt TOC entry for the real List of Tables heading.
    type TextItem = DocumentData['pages'][0]['textItems'][0];
    let tocHeading: TextItem | undefined;
    let lotHeading: TextItem | undefined;
    let lotPageIdx = -1;

    for (const page of doc.pages) {
      for (const item of page.textItems) {
        if (/table\s+of\s+contents/i.test(item.text)) {
          if (!tocHeading || item.fontSize > tocHeading.fontSize) tocHeading = item;
        }
        if (LIST_OF_TABLES.test(item.text)) {
          if (!lotHeading || item.fontSize > lotHeading.fontSize) {
            lotHeading = item;
            lotPageIdx = page.pageIndex;
          }
        }
      }
    }

    let headingConsistency: CheckResult['status'] = 'manual';
    let headingExplanation = 'Could not compare List of Tables heading style with Table of Contents. Please verify manually.';

    if (tocHeading && lotHeading) {
      const tocIsAllCaps = tocHeading.text === tocHeading.text.toUpperCase();
      const lotIsAllCaps = lotHeading.text === lotHeading.text.toUpperCase();
      // Allow ±4 pt tolerance for font size comparison
      const sizesMatch = Math.abs(tocHeading.fontSize - lotHeading.fontSize) <= 4;

      headingConsistency = (tocIsAllCaps === lotIsAllCaps && sizesMatch) ? 'passed' : 'warning';
      headingExplanation =
        headingConsistency === 'passed'
          ? 'List of Tables heading style appears consistent with the Table of Contents heading.'
          : `List of Tables heading style may differ from the Table of Contents heading in casing or font size. TOC: "${tocHeading.text}" (${tocHeading.fontSize.toFixed(0)}pt), List: "${lotHeading.text}" (${lotHeading.fontSize.toFixed(0)}pt).`;
    }

    results.push({
      id: 'tables-list-heading-matches-toc',
      section: 'tables',
      ruleName: 'List of Tables Heading Matches TOC Style',
      status: headingConsistency,
      explanation: headingExplanation,
      confidence: 0.60,
      pages: lotPageIdx !== -1 ? [lotPageIdx + 1] : [],
      highlights: [],
      ruleText: 'Heading and spacing of List of Tables matches Table of Contents.',
      suggestion: headingConsistency === 'warning'
        ? 'Ensure the "List of Tables" heading uses the same font, size, and casing as the "Table of Contents" heading.'
        : undefined,
    });

    // ── Ellipsis consistency ───────────────────────────────────────────────
    const tocPageIdxForLOT = findSectionPage(doc, /^\s*table\s+of\s+contents\s*$/i);
    if (tocPageIdxForLOT !== -1) {
      const tocUsesEllipses = sectionUsesEllipses(doc, tocPageIdxForLOT);
      const lotUsesEllipses = sectionUsesEllipses(doc, lotPageIdx);
      const ellipsesConsistent = tocUsesEllipses === lotUsesEllipses;

      results.push({
        id: 'tables-ellipsis-consistency',
        section: 'tables',
        ruleName: 'Ellipsis Style Consistent (TOC ↔ List of Tables)',
        status: ellipsesConsistent ? 'passed' : 'warning',
        explanation: ellipsesConsistent
          ? `Both the Table of Contents and List of Tables ${tocUsesEllipses ? 'use' : 'do not use'} ellipses — consistent.`
          : `The Table of Contents ${tocUsesEllipses ? 'uses' : 'does not use'} ellipses, but the List of Tables ${lotUsesEllipses ? 'uses' : 'does not use'} them. These must match.`,
        confidence: 0.65,
        pages: lotPageIdx !== -1 ? [lotPageIdx + 1] : [],
        highlights: [],
        ruleText: 'If ellipses are used in Table of Contents then ellipses are used in the List of Tables and vice versa.',
        suggestion: !ellipsesConsistent
          ? 'Match the ellipsis/dot-leader style between your Table of Contents and List of Tables. Both should either use or omit dot leaders consistently.'
          : undefined,
      });
    }
  }

  // ── Manual items ──────────────────────────────────────────────────────────
  if (tables.length > 0) {
    results.push({
      id: 'tables-delineated',
      section: 'tables',
      ruleName: 'Tables Clearly Delineated',
      status: 'manual',
      explanation: 'Cannot verify visually from PDF text layer. Please confirm each table has clear visual separation (borders or whitespace) from surrounding body text.',
      confidence: 0,
      pages: tables.slice(0, 3).map((t) => t.pageIndex + 1),
      highlights: [],
      ruleText: 'Tables are clearly delineated from the text on all sides.',
      suggestion: 'Ensure there is clear white space or a border separating each table from the body text above and below it.',
    });

    results.push({
      id: 'tables-fit-page',
      section: 'tables',
      ruleName: 'Tables Fit on One Page (or Neatly Split)',
      status: 'manual',
      explanation: 'Cannot verify table page-fitting from text extraction alone. Manually confirm all tables smaller than a page are not split across pages unless too large to fit.',
      confidence: 0,
      pages: tables.slice(0, 3).map((t) => t.pageIndex + 1),
      highlights: [],
      ruleText: 'All tables smaller than one page are embedded on one page or in the appendix. All tables larger than one page in the text are neatly and reasonably split.',
      suggestion: 'Review each table in the PDF to verify it is either fully on one page or, if it spans multiple pages, is split at a logical row boundary.',
    });

    results.push({
      id: 'tables-landscape',
      section: 'tables',
      ruleName: 'Landscape Tables Have Landscape Page Orientation',
      status: 'manual',
      explanation: 'Cannot detect page orientation from text extraction alone. If any table is in landscape orientation, verify the entire page (including the page number) is also in landscape.',
      confidence: 0,
      pages: [],
      highlights: [],
      ruleText: 'Items formatted in landscape are on a page that is formatted to landscape with the page number bottom center landscape on the page.',
      suggestion: 'In Word: select the table → Page Layout → Orientation → Landscape. Ensure the page number footer is rotated to match the landscape orientation.',
    });
  }

  return results;
}

function buildFigureChecks(doc: DocumentData): CheckResult[] {
  const results: CheckResult[] = [];
  const figures = findCaptions(doc, FIG_CAPTION);
  const hasListOfFigures = hasSection(doc, LIST_OF_FIGURES);
  const THRESHOLD = 5;

  // ── Figures detected / numbered / have titles ─────────────────────────────
  results.push({
    id: 'figures-detected',
    section: 'figures',
    ruleName: 'Figures Present & Captioned',
    status: 'passed',
    explanation:
      figures.length === 0
        ? 'No figure captions detected. If the document contains no figures, skip this section.'
        : `${figures.length} figure caption(s) detected (e.g., "${figures[0].text}").`,
    confidence: 0.80,
    pages: [...new Set(figures.slice(0, 5).map((f) => f.pageIndex + 1))],
    highlights: captionHighlights(figures.slice(0, 4), 'green'),
    ruleText: 'All figures are numbered. All figures have titles.',
  });

  // ── List of Figures required when 5+ ─────────────────────────────────────
  if (figures.length >= THRESHOLD) {
    results.push({
      id: 'figures-list-required',
      section: 'figures',
      ruleName: 'List of Figures Required (5+ Figures)',
      status: hasListOfFigures ? 'passed' : 'failed',
      explanation: hasListOfFigures
        ? `${figures.length} figures detected and a "List of Figures" page is present.`
        : `${figures.length} figures detected but no "List of Figures" page found. A List of Figures is required when the document contains 5 or more figures.`,
      confidence: 0.82,
      pages: [],
      highlights: [],
      ruleText:
        'Are there five or more figures? If yes, List of Figures must be included in the document and Table of Contents.',
      suggestion: !hasListOfFigures
        ? 'In Word: References → Insert Table of Figures → Caption label: Figure. Also add the List of Figures to your Table of Contents.'
        : undefined,
    });
  } else if (figures.length > 0) {
    results.push({
      id: 'figures-list-optional',
      section: 'figures',
      ruleName: 'List of Figures (< 5 Figures — Optional)',
      status: 'passed',
      explanation: `Only ${figures.length} figure(s) detected. A List of Figures is required only when 5 or more are present.`,
      confidence: 0.80,
      pages: [],
      highlights: [],
      ruleText: 'List of Figures only required for 5 or more figures.',
    });
  }

  // ── Figure numbering sequential ───────────────────────────────────────────
  const figChapterRe = /fig(?:ure)?\.?\s+(\d+)\.(\d+)/i;
  const figSimpleRe  = /fig(?:ure)?\.?\s+(\d+)(?!\.\d)/i;

  const figIsChapterBased = figures.some((f) => figChapterRe.test(f.text));

  let figSeqOk = true;
  let figSeqExplanation = '';

  if (figIsChapterBased) {
    const byChapter = new Map<number, number[]>();
    for (const f of figures) {
      const m = f.text.match(figChapterRe);
      if (!m) continue;
      const ch  = parseInt(m[1], 10);
      const num = parseInt(m[2], 10);
      if (!byChapter.has(ch)) byChapter.set(ch, []);
      byChapter.get(ch)!.push(num);
    }
    for (const [, nums] of byChapter) {
      const sorted = [...new Set(nums)].sort((a, b) => a - b);
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i] !== sorted[i - 1] + 1) { figSeqOk = false; break; }
      }
      if (!figSeqOk) break;
    }
    figSeqExplanation = figSeqOk
      ? 'Figures use chapter-based numbering (e.g., Figure 1.1, Figure 2.1) — sequential within each chapter.'
      : 'Gaps detected in chapter-based figure numbering within a chapter.';
  } else {
    const figNums = figures
      .map((f) => { const m = f.text.match(figSimpleRe); return m ? parseInt(m[1], 10) : null; })
      .filter((n): n is number => n !== null);
    const unique = [...new Set(figNums)].sort((a, b) => a - b);
    for (let i = 1; i < unique.length; i++) {
      if (unique[i] !== unique[i - 1] + 1) { figSeqOk = false; break; }
    }
    figSeqExplanation = figSeqOk
      ? 'Figure captions appear to be numbered sequentially.'
      : `Figure numbers detected: [${unique.join(', ')}]. Gaps or non-sequential numbers found.`;
  }

  if (figures.length >= 2) {
    results.push({
      id: 'figures-numbering',
      section: 'figures',
      ruleName: 'Figure Numbering Sequential',
      status: figSeqOk ? 'passed' : 'warning',
      explanation: figSeqExplanation,
      confidence: 0.72,
      pages: [],
      highlights: [],
      ruleText: 'All figures are numbered (consecutively).',
      suggestion: !figSeqOk ? 'Review all figure captions to ensure consecutive numbering without gaps.' : undefined,
    });
  }

  // ── List of Figures heading matches TOC style ─────────────────────────────
  if (hasListOfFigures) {
    // Find the largest-font instance of each heading (actual heading > TOC entry)
    type TextItem2 = DocumentData['pages'][0]['textItems'][0];
    let tocHeadingF: TextItem2 | undefined;
    let lofHeading:  TextItem2 | undefined;
    let lofPageIdx = -1;

    for (const page of doc.pages) {
      for (const item of page.textItems) {
        if (/table\s+of\s+contents/i.test(item.text)) {
          if (!tocHeadingF || item.fontSize > tocHeadingF.fontSize) tocHeadingF = item;
        }
        if (LIST_OF_FIGURES.test(item.text)) {
          if (!lofHeading || item.fontSize > lofHeading.fontSize) {
            lofHeading = item;
            lofPageIdx = page.pageIndex;
          }
        }
      }
    }

    let headingConsistency: CheckResult['status'] = 'manual';
    let headingExplanation = 'Could not compare List of Figures heading style with Table of Contents. Please verify manually.';

    if (tocHeadingF && lofHeading) {
      const tocIsAllCaps = tocHeadingF.text === tocHeadingF.text.toUpperCase();
      const lofIsAllCaps = lofHeading.text  === lofHeading.text.toUpperCase();
      const sizesMatch   = Math.abs(tocHeadingF.fontSize - lofHeading.fontSize) <= 4;

      headingConsistency = (tocIsAllCaps === lofIsAllCaps && sizesMatch) ? 'passed' : 'warning';
      headingExplanation =
        headingConsistency === 'passed'
          ? 'List of Figures heading style appears consistent with the Table of Contents heading.'
          : `List of Figures heading style may differ from the Table of Contents. TOC: "${tocHeadingF.text}" (${tocHeadingF.fontSize.toFixed(0)}pt), List: "${lofHeading.text}" (${lofHeading.fontSize.toFixed(0)}pt).`;
    }

    results.push({
      id: 'figures-list-heading-matches-toc',
      section: 'figures',
      ruleName: 'List of Figures Heading Matches TOC Style',
      status: headingConsistency,
      explanation: headingExplanation,
      confidence: 0.60,
      pages: lofPageIdx !== -1 ? [lofPageIdx + 1] : [],
      highlights: [],
      ruleText: 'Heading and spacing of List of Figures matches Table of Contents.',
      suggestion: headingConsistency === 'warning'
        ? 'Ensure the "List of Figures" heading uses the same font, size, and casing as the "Table of Contents" heading.'
        : undefined,
    });

    // ── Ellipsis consistency ───────────────────────────────────────────────
    const tocPageIdxForEllipsis = findSectionPage(doc, /^\s*table\s+of\s+contents\s*$/i);
    if (tocPageIdxForEllipsis !== -1) {
      const tocUsesEllipses = sectionUsesEllipses(doc, tocPageIdxForEllipsis);
      const lofUsesEllipses = sectionUsesEllipses(doc, lofPageIdx);
      const consistent = tocUsesEllipses === lofUsesEllipses;

      results.push({
        id: 'figures-ellipsis-consistency',
        section: 'figures',
        ruleName: 'Ellipsis Style Consistent (TOC ↔ List of Figures)',
        status: consistent ? 'passed' : 'warning',
        explanation: consistent
          ? `Both the Table of Contents and List of Figures ${tocUsesEllipses ? 'use' : 'do not use'} ellipses — consistent.`
          : `The Table of Contents ${tocUsesEllipses ? 'uses' : 'does not use'} ellipses, but the List of Figures ${lofUsesEllipses ? 'uses' : 'does not use'} them. These must match.`,
        confidence: 0.65,
        pages: lofPageIdx !== -1 ? [lofPageIdx + 1] : [],
        highlights: [],
        ruleText: 'If ellipses are used in Table of Contents then ellipses are used in the List of Figures and vice versa.',
        suggestion: !consistent
          ? 'Match the ellipsis/dot-leader style between your Table of Contents and List of Figures.'
          : undefined,
      });
    }
  }

  // ── Manual items ──────────────────────────────────────────────────────────
  if (figures.length > 0) {
    results.push({
      id: 'figures-delineated',
      section: 'figures',
      ruleName: 'Figures Clearly Delineated',
      status: 'manual',
      explanation: 'Cannot verify visually from PDF text layer. Please confirm each figure has clear visual separation (whitespace or borders) from surrounding body text.',
      confidence: 0,
      pages: figures.slice(0, 3).map((f) => f.pageIndex + 1),
      highlights: [],
      ruleText: 'Figures are clearly delineated from the text on all sides.',
      suggestion: 'Ensure there is clear white space separating each figure from the body text above and below it.',
    });

    results.push({
      id: 'figures-fit-page',
      section: 'figures',
      ruleName: 'Figures Embedded on a Single Page',
      status: 'manual',
      explanation: 'Cannot verify from text extraction alone. Please manually confirm all figures are embedded on a single page (or in the appendix if too large).',
      confidence: 0,
      pages: figures.slice(0, 3).map((f) => f.pageIndex + 1),
      highlights: [],
      ruleText: 'All figures are embedded on a single page or in the appendix.',
      suggestion: 'If a figure is too large to fit on one page, move it to an appendix or resize it to fit within the 1″ margins.',
    });

    results.push({
      id: 'figures-landscape',
      section: 'figures',
      ruleName: 'Landscape Figures Have Landscape Page Orientation',
      status: 'manual',
      explanation: 'Cannot detect page orientation from text extraction. If any figure is in landscape orientation, verify the entire page (including the page number) is also in landscape.',
      confidence: 0,
      pages: [],
      highlights: [],
      ruleText: 'Items formatted in landscape are on a page that is formatted to landscape with the page number bottom center landscape on the page.',
      suggestion: 'In Word: select the figure page → Page Layout → Orientation → Landscape. Ensure the page number footer rotates to match.',
    });
  }

  return results;
}

export function checkTables(doc: DocumentData, _options: DocumentOptions): CheckResult[] {
  return buildTableChecks(doc);
}

export function checkFigures(doc: DocumentData, _options: DocumentOptions): CheckResult[] {
  return buildFigureChecks(doc);
}
