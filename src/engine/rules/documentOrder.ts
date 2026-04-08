/**
 * documentOrder.ts – Section ordering checks.
 *
 * Official document order (per UNLV checklist):
 *  1.  Cover Page                        (required)
 *  2.  Copyright Page                    (optional)
 *  3.  Abstract (iii)                    (required)
 *  4.  Acknowledgements                  (optional)
 *  5.  Dedication                        (optional, not required in TOC)
 *  6.  Preface                           (optional)
 *  7.  Table of Contents                 (required, NOT listed in TOC)
 *  8.  List of Tables                    (required if 5+ tables)
 *  9.  List of Figures                   (required if 5+ figures)
 *  10. Other optional lists              (Schemas, Algorithms, Plates, Abbreviations)
 *  11. Text / Chapters (page 1)          (required)
 *  12. Appendix / Appendices             (optional)
 *  13. Bibliography / References         (required for most)
 *  14. Curriculum Vitae                  (required, last)
 */

import type { CheckResult, DocumentData, DocumentOptions } from '../../types';

interface SectionLocation {
  name: string;
  pageIndex: number;
}

// Patterns intentionally use start-anchor only (no end-anchor) so they match
// headings that have trailing subtitles or numbering (e.g. "CHAPTER 1: Introduction").
// Curriculum Vitae uses a substring match because it may appear mid-line.
const SECTION_PATTERNS: { name: string; pattern: RegExp }[] = [
  { name: 'Copyright',             pattern: /^\s*copyright\b/i },
  { name: 'Abstract',              pattern: /^\s*abstract\s*$/i },
  { name: 'Acknowledgements',      pattern: /^\s*acknowledgements?\b/i },
  { name: 'Dedication',            pattern: /^\s*dedication\s*$/i },
  { name: 'Preface',               pattern: /^\s*preface\s*$/i },
  { name: 'Table of Contents',     pattern: /^\s*table\s+of\s+contents/i },
  { name: 'List of Tables',        pattern: /^\s*list\s+of\s+tables/i },
  { name: 'List of Figures',       pattern: /^\s*list\s+of\s+(figures|illustrations)/i },
  { name: 'List of Schemas',       pattern: /^\s*list\s+of\s+schemas/i },
  { name: 'List of Algorithms',    pattern: /^\s*list\s+of\s+algorithms/i },
  { name: 'List of Plates',        pattern: /^\s*list\s+of\s+plates/i },
  { name: 'List of Abbreviations', pattern: /^\s*list\s+of\s+abbreviations/i },
  // Chapter: heading line starts with "Chapter" + a number/word
  { name: 'Chapter',               pattern: /^\s*chapter\s+([0-9]+|[IVXLCDM]+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i },
  // Appendix: heading starts with "Appendix" optionally followed by letter/number
  { name: 'Appendix',              pattern: /^\s*appendix\b/i },
  { name: 'References',            pattern: /^\s*(references|bibliography|works\s+cited)\s*$/i },
  // CV: substring match in case it's prefixed/suffixed
  { name: 'Curriculum Vitae',      pattern: /curriculum\s+vitae/i },
];

/**
 * Build logical lines from a list of text items by grouping items whose
 * y-coordinates are within 4pt of each other, joining them left-to-right.
 * This handles headings that PDF.js splits across multiple text runs
 * (e.g. "TABLE" + "OF CONTENTS" extracted as two separate items).
 */
function buildLines(items: DocumentData['pages'][0]['textItems']): string[] {
  if (items.length === 0) return [];

  const sorted = [...items].sort((a, b) =>
    b.y !== a.y ? b.y - a.y : a.x - b.x
  );

  const lines: string[] = [];
  let group: typeof sorted = [];
  let groupY = sorted[0].y;

  for (const item of sorted) {
    if (Math.abs(item.y - groupY) <= 4) {
      group.push(item);
    } else {
      lines.push(group.map((t) => t.text).join(' ').trim());
      group = [item];
      groupY = item.y;
    }
  }
  if (group.length) lines.push(group.map((t) => t.text).join(' ').trim());

  return lines.filter(Boolean);
}

/**
 * Returns true if `text` looks like a TOC listing entry, not a real heading.
 * TOC entries end with dot-leaders + a page number, e.g.:
 *   "Curriculum Vitae ................ 145"
 *   "Bibliography  135"
 *   "List of Tables ........... ix"
 * Matches: 3+ dots OR Roman/Arabic page number preceded by 1+ whitespace at end.
 */
function isTOCEntry(text: string): boolean {
  return (
    /\.{3,}/.test(text) ||                              // contains dot-leaders
    /\s+[ivxlcdmIVXLCDM]{1,6}\s*$/.test(text) ||      // ends with Roman numeral
    /\s+\d{2,4}\s*$/.test(text)                        // ends with 2–4 digit page number
  );
}

// Body sections only appear AFTER the front matter / TOC.
// We skip the TOC page + the next MAX_TOC_SPAN pages so that TOC listings
// for these sections are never mistaken for the real headings.
const BODY_SECTIONS = new Set(['Chapter', 'Appendix', 'References', 'Curriculum Vitae']);
const MAX_TOC_SPAN  = 14; // generous: most TOCs are ≤ 14 pages

export function findSections(doc: DocumentData): SectionLocation[] {
  const found: SectionLocation[] = [];
  const seen = new Set<string>();
  let tocPageIndex = -1; // set when we first detect the TOC heading

  for (const page of doc.pages) {
    // Only consider text in the top 55 % of the page (headings are always near top).
    // PDF y-axis: 0 = bottom, page.height = top — so y > 0.45×H = top 55 %.
    const topItems = page.textItems.filter((t) => t.y > page.height * 0.45);

    // Test only JOINED logical lines (not individual items).
    // This prevents a split TOC entry like "Chapter 5" (one item) + "... 69" (another item)
    // from being detected — the joined line "Chapter 5 Discussion ... 69" IS caught by isTOCEntry.
    const lines = buildLines(topItems);

    for (const text of lines) {
      if (!text || isTOCEntry(text)) continue;

      for (const { name, pattern } of SECTION_PATTERNS) {
        if (seen.has(name)) continue;

        // Body sections must be detected AFTER the TOC span ends.
        // This prevents a lone "Curriculum Vitae" entry at the top of the last
        // TOC page from being recorded as the real CV section.
        if (
          BODY_SECTIONS.has(name) &&
          tocPageIndex !== -1 &&
          page.pageIndex <= tocPageIndex + MAX_TOC_SPAN
        ) continue;

        if (pattern.test(text)) {
          if (name === 'Table of Contents') tocPageIndex = page.pageIndex;
          found.push({ name, pageIndex: page.pageIndex });
          seen.add(name);
          break;
        }
      }
    }
  }

  found.sort((a, b) => a.pageIndex - b.pageIndex);
  return found;
}

export function checkDocumentOrder(doc: DocumentData, _options: DocumentOptions): CheckResult[] {
  const results: CheckResult[] = [];
  const sections = findSections(doc);

  const get = (name: string) => sections.find((s) => s.name === name);

  const copyright  = get('Copyright');
  const abstract   = get('Abstract');
  const toc        = get('Table of Contents');
  const chapter    = get('Chapter');
  const appendix   = get('Appendix');
  const refs       = get('References');
  const cv         = get('Curriculum Vitae');
  const listTables = get('List of Tables');
  const listFigs   = get('List of Figures');
  const ack        = get('Acknowledgements');
  const dedication = get('Dedication');
  const preface    = get('Preface');

  // ── 1. Copyright page is before Abstract (if present) ────────────────────
  if (copyright) {
    const copyrightBeforeAbstract =
      !abstract || copyright.pageIndex < abstract.pageIndex;

    results.push({
      id: 'order-copyright-before-abstract',
      section: 'document-order',
      ruleName: 'Copyright Page Before Abstract',
      status: copyrightBeforeAbstract ? 'passed' : 'failed',
      explanation: copyrightBeforeAbstract
        ? `Copyright page found on page ${copyright.pageIndex + 1}, before the Abstract on page ${abstract?.pageIndex != null ? abstract.pageIndex + 1 : '?'}.`
        : `Copyright page (page ${copyright.pageIndex + 1}) appears after the Abstract (page ${abstract!.pageIndex + 1}). Copyright must come before the Abstract.`,
      confidence: 0.80,
      pages: [copyright.pageIndex + 1],
      highlights: [],
      ruleText: 'Document order: Cover Page → Copyright page (optional) → Abstract.',
      suggestion: !copyrightBeforeAbstract
        ? 'Move the copyright page to immediately after the cover page and before the Abstract.'
        : undefined,
    });
  }

  // ── 2. Abstract before Table of Contents ──────────────────────────────────
  results.push({
    id: 'order-abstract-before-toc',
    section: 'document-order',
    ruleName: 'Abstract Before Table of Contents',
    status:
      !abstract ? 'failed'
      : !toc ? 'manual'
      : abstract.pageIndex < toc.pageIndex ? 'passed'
      : 'failed',
    explanation:
      !abstract
        ? 'No Abstract section was detected. The Abstract is required.'
        : !toc
        ? 'No Table of Contents detected; cannot verify order.'
        : abstract.pageIndex < toc.pageIndex
        ? `Abstract (page ${abstract.pageIndex + 1}) precedes Table of Contents (page ${toc.pageIndex + 1}).`
        : `Abstract (page ${abstract.pageIndex + 1}) appears after the Table of Contents (page ${toc.pageIndex + 1}). Abstract must come first.`,
    confidence: 0.80,
    pages: [abstract?.pageIndex != null ? abstract.pageIndex + 1 : 1],
    highlights: [],
    ruleText: 'Abstract (iii) (required) appears before Table of Contents.',
    suggestion:
      !abstract
        ? 'Add an Abstract section — it is required for all UNLV theses and dissertations.'
        : abstract && toc && abstract.pageIndex >= toc.pageIndex
        ? 'Move the Abstract to before the Table of Contents.'
        : undefined,
  });

  // ── 3. Optional front matter order (Acknowledgements / Dedication / Preface) ──
  // All should appear after Abstract and before TOC
  const optionalFront: Array<{ name: string; loc: SectionLocation | undefined }> = [
    { name: 'Acknowledgements', loc: ack },
    { name: 'Dedication', loc: dedication },
    { name: 'Preface', loc: preface },
  ];

  for (const { name, loc } of optionalFront) {
    if (!loc) continue; // optional — skip if not present

    const before = !abstract || loc.pageIndex > abstract.pageIndex;
    const after  = !toc || loc.pageIndex < toc.pageIndex;

    results.push({
      id: `order-${name.toLowerCase()}-position`,
      section: 'document-order',
      ruleName: `${name} Position`,
      status: before && after ? 'passed' : 'warning',
      explanation:
        before && after
          ? `${name} found on page ${loc.pageIndex + 1}, correctly positioned after the Abstract and before the Table of Contents.`
          : `${name} (page ${loc.pageIndex + 1}) may be out of order. It should appear after the Abstract and before the Table of Contents.`,
      confidence: 0.70,
      pages: [loc.pageIndex + 1],
      highlights: [],
      ruleText: `${name} (optional) appears in the front matter between the Abstract and Table of Contents.`,
      suggestion:
        !(before && after)
          ? `Move the ${name} section to between the Abstract and Table of Contents in the document order.`
          : undefined,
    });
  }

  // ── 4. Dedication note: not required in TOC ───────────────────────────────
  if (dedication) {
    results.push({
      id: 'order-dedication-not-in-toc',
      section: 'document-order',
      ruleName: 'Dedication Not Required in TOC',
      status: 'manual',
      explanation:
        'Dedication section detected. Per UNLV guidelines, the Dedication does not have to be listed in the Table of Contents (it is optional to include it). Please verify manually.',
      confidence: 0,
      pages: [dedication.pageIndex + 1],
      highlights: [],
      ruleText: 'Dedication (optional and does not have to be listed in Table of Contents).',
    });
  }

  // ── 5. TOC before chapters ────────────────────────────────────────────────
  results.push({
    id: 'order-toc-before-chapters',
    section: 'document-order',
    ruleName: 'Table of Contents Before Chapters',
    status:
      !toc ? 'manual'
      : !chapter ? 'manual'
      : toc.pageIndex < chapter.pageIndex ? 'passed'
      : 'failed',
    explanation:
      !toc ? 'No Table of Contents detected.'
      : !chapter ? 'No chapter headings detected; cannot verify order.'
      : toc.pageIndex < chapter.pageIndex
        ? `TOC (page ${toc.pageIndex + 1}) precedes Chapter 1 (page ${chapter.pageIndex + 1}).`
        : `TOC appears after chapters. The TOC must come before the main text.`,
    confidence: 0.75,
    pages: toc ? [toc.pageIndex + 1] : [],
    highlights: [],
    ruleText: 'Table of Contents (required) appears before the main text.',
  });

  // ── 6. Lists before chapters ──────────────────────────────────────────────
  const listsBeforeChapters =
    (!listTables || !chapter || listTables.pageIndex < chapter.pageIndex) &&
    (!listFigs   || !chapter || listFigs.pageIndex   < chapter.pageIndex);

  results.push({
    id: 'order-lists-before-chapters',
    section: 'document-order',
    ruleName: 'Lists of Tables/Figures in Front Matter',
    status: listsBeforeChapters ? 'passed' : 'failed',
    explanation: listsBeforeChapters
      ? 'List of Tables and/or List of Figures appear before the main chapters.'
      : 'A List of Tables or List of Figures was found after the main chapters begin. These lists must appear in the front matter.',
    confidence: 0.75,
    pages: [
      listTables?.pageIndex != null ? listTables.pageIndex + 1 : 0,
      listFigs?.pageIndex != null   ? listFigs.pageIndex + 1   : 0,
    ].filter(Boolean),
    highlights: [],
    ruleText: 'List of Tables / List of Figures appear in the front matter before the main text.',
    suggestion: !listsBeforeChapters
      ? 'Move the List of Tables and/or List of Figures to the front matter section, before Chapter 1.'
      : undefined,
  });

  // ── 7. Appendix before References ─────────────────────────────────────────
  if (appendix && refs) {
    const appendixBeforeRefs = appendix.pageIndex < refs.pageIndex;
    results.push({
      id: 'order-appendix-before-refs',
      section: 'document-order',
      ruleName: 'Appendix Before References',
      status: appendixBeforeRefs ? 'passed' : 'failed',
      explanation: appendixBeforeRefs
        ? `Appendix (page ${appendix.pageIndex + 1}) appears before References (page ${refs.pageIndex + 1}).`
        : `Appendix (page ${appendix.pageIndex + 1}) appears after References (page ${refs.pageIndex + 1}). Appendices must come before References.`,
      confidence: 0.78,
      pages: [appendix.pageIndex + 1],
      highlights: [],
      ruleText: 'Appendix (Appendices) (optional) appears before Bibliography/References.',
      suggestion: !appendixBeforeRefs
        ? 'Move all appendices to before the References/Bibliography section.'
        : undefined,
    });
  }

  // ── 8. References before CV ───────────────────────────────────────────────
  const refsBeforeCV = !refs || !cv || refs.pageIndex < cv.pageIndex;

  results.push({
    id: 'order-refs-before-cv',
    section: 'document-order',
    ruleName: 'References Before Curriculum Vitae',
    status: !refs ? 'manual' : !cv ? 'manual' : refsBeforeCV ? 'passed' : 'failed',
    explanation:
      !refs ? 'No References/Bibliography section detected.'
      : !cv  ? 'No Curriculum Vitae section detected.'
      : refsBeforeCV
        ? `References (page ${refs.pageIndex + 1}) precede the CV (page ${cv.pageIndex + 1}).`
        : `References appear after the Curriculum Vitae. References must precede the CV.`,
    confidence: 0.80,
    pages: refs ? [refs.pageIndex + 1] : [],
    highlights: [],
    ruleText:
      'Bibliography/References (required) appears before Curriculum Vitae.',
  });

  // ── 9. CV is last ─────────────────────────────────────────────────────────
  const cvIsLast =
    cv &&
    sections.every(
      (s) => s.name === 'Curriculum Vitae' || s.pageIndex <= cv.pageIndex
    );

  results.push({
    id: 'order-cv-last',
    section: 'document-order',
    ruleName: 'Curriculum Vitae Is Last Section',
    status: !cv ? 'failed' : cvIsLast ? 'passed' : 'failed',
    explanation:
      !cv
        ? 'No Curriculum Vitae section was detected. The CV is required as the final section of every UNLV thesis/dissertation.'
        : cvIsLast
        ? `Curriculum Vitae (page ${cv.pageIndex + 1}) appears to be the last major section.`
        : `Curriculum Vitae (page ${cv.pageIndex + 1}) is not the last section detected.`,
    confidence: 0.80,
    pages: cv ? [cv.pageIndex + 1] : [],
    highlights: [],
    ruleText: 'Curriculum Vitae (required) is the last item in the document.',
    suggestion: !cv
      ? 'Add a Curriculum Vitae section as the very last section of your document, after the References.'
      : !cvIsLast
      ? 'Move the Curriculum Vitae to after the References/Bibliography so it is the final section.'
      : undefined,
  });

  return results;
}
