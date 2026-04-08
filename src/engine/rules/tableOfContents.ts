/**
 * tableOfContents.ts – Table of Contents formatting checks.
 *
 * Official checklist items covered:
 *  ✓ TOC is titled "Table of Contents" (presence + heading detected)
 *  ✓ All required items from organization list appear
 *  ✓ Chapter entries appear
 *  ✓ TOC itself is NOT listed within the TOC
 *  M  Styles for heading levels consistent in font, size, casing
 *  M  Major sections organized consistently (sections/numbered/chapters) in TOC and text
 *  M  Heading levels consistent between chapters
 *
 * NOTE on heading casing: The official checklist specifies the TOC is titled
 * "Table of Contents" (title case). However many UNLV templates use ALL CAPS
 * for all major section headings. We check that the TOC heading is present
 * and flag if it differs from the style used for other major headings.
 */

import type { CheckResult, DocumentData, DocumentOptions, Highlight } from '../../types';

export const TOC_LABELS = [
  'table of contents',
  'contents',
];

const REQUIRED_IN_TOC = [
  'abstract',
  'list of tables',
  'list of figures',
  'curriculum vitae',
];

/** Returns the page index of the TOC page, or -1 if not found. */
export function findTOCPage(doc: DocumentData): number {
  for (const page of doc.pages) {
    const combined = page.textItems.map((t) => t.text.toLowerCase()).join(' ');
    if (!TOC_LABELS.some((lbl) => combined.includes(lbl))) continue;

    // Confirm it looks like a TOC (has page number references or dot leaders)
    const hasDots = combined.includes('....') || combined.includes('……');
    const hasNumbers = /\d{1,3}(\s*)$/.test(combined);
    const headingMatch = TOC_LABELS.some((lbl) =>
      page.textItems.some((t) => t.text.toLowerCase().trim() === lbl)
    );

    if (headingMatch || hasDots || hasNumbers) return page.pageIndex;
  }
  return -1;
}

export function checkTableOfContents(doc: DocumentData, _options: DocumentOptions): CheckResult[] {
  const results: CheckResult[] = [];
  const tocPageIdx = findTOCPage(doc);

  // ── 1. TOC exists ─────────────────────────────────────────────────────────
  if (tocPageIdx === -1) {
    results.push({
      id: 'toc-exists',
      section: 'table-of-contents',
      ruleName: 'Table of Contents Present',
      status: 'failed',
      explanation:
        'No Table of Contents page was detected. A TOC is required for all UNLV theses and dissertations.',
      confidence: 0.75,
      pages: [],
      highlights: [],
      ruleText:
        'All required items from the organization list appear in Table of Contents.',
      suggestion:
        'Add a Table of Contents page after the Abstract. In Word: References → Table of Contents → Automatic Table.',
    });
    results.push(...tocNotFoundStubs());
    return results;
  }

  results.push({
    id: 'toc-exists',
    section: 'table-of-contents',
    ruleName: 'Table of Contents Present',
    status: 'passed',
    explanation: `Table of Contents detected on page ${tocPageIdx + 1}.`,
    confidence: 0.85,
    pages: [tocPageIdx + 1],
    highlights: [],
    ruleText: 'Table of Contents is present in the document.',
  });

  // ── 2. TOC heading label ──────────────────────────────────────────────────
  // Official rule: TOC is titled "Table of Contents".
  // Many UNLV templates use ALL CAPS ("TABLE OF CONTENTS") to match other major headings.
  // We check that the heading exists and note the casing convention.
  const tocPage = doc.pages[tocPageIdx];
  const headingItem = tocPage.textItems.find((t) =>
    TOC_LABELS.some((lbl) => t.text.toLowerCase().trim() === lbl)
  );

  let headingStatus: CheckResult['status'] = 'manual';
  let headingExplanation =
    'Could not clearly identify the TOC heading text. Please verify it is labeled "Table of Contents" (or "TABLE OF CONTENTS" to match other heading styles).';

  if (headingItem) {
    const text = headingItem.text.trim();
    const isTitleCase = text === 'Table of Contents';
    const isAllCaps = text === 'TABLE OF CONTENTS';
    headingStatus = isTitleCase || isAllCaps ? 'passed' : 'warning';
    headingExplanation =
      isTitleCase
        ? 'The heading reads "Table of Contents" exactly as specified in the checklist.'
        : isAllCaps
        ? 'The heading reads "TABLE OF CONTENTS". This is accepted by many UNLV templates but the official checklist specifies "Table of Contents" (title case). Ensure your heading style is consistent with other major section headings throughout the document.'
        : `The TOC heading reads "${text}". It should be either "Table of Contents" (per the checklist) or "TABLE OF CONTENTS" to match major heading styles.`;
  }

  const headingHighlights: Highlight[] =
    headingItem && headingStatus === 'warning'
      ? [{
          pageIndex: tocPageIdx,
          x: headingItem.x / tocPage.width,
          y: (tocPage.height - headingItem.y - headingItem.height) / tocPage.height,
          width: Math.max(headingItem.width / tocPage.width, 0.25),
          height: Math.max(headingItem.height / tocPage.height, 0.02),
          color: 'yellow',
          label: 'Check heading label/casing',
        }]
      : [];

  results.push({
    id: 'toc-heading-label',
    section: 'table-of-contents',
    ruleName: 'TOC Heading: "Table of Contents"',
    status: headingStatus,
    explanation: headingExplanation,
    confidence: headingItem ? 0.80 : 0.3,
    pages: [tocPageIdx + 1],
    highlights: headingHighlights,
    ruleText:
      'Table of Contents is titled "Table of Contents". Styles for the levels of headings and titles are consistent in font, size, casing, etc.',
    suggestion:
      headingStatus === 'warning'
        ? 'Ensure the TOC heading label matches the style of other major section headings (e.g., "ABSTRACT", "REFERENCES") throughout your document for consistency.'
        : undefined,
  });

  // ── 3. TOC is NOT listed within itself ────────────────────────────────────
  // The official order says "Table of Contents (required but does not need to be listed in Table of Contents)"
  // Scan up to 14 pages after the TOC heading to cover multi-page TOCs.
  const tocText = doc.pages
    .slice(tocPageIdx, Math.min(tocPageIdx + 14, doc.pages.length))
    .flatMap((p) => p.textItems)
    .map((t) => t.text.toLowerCase())
    .join(' ');

  const tocListsItself =
    (tocText.match(/table of contents/g) || []).length > 1;

  results.push({
    id: 'toc-not-self-listed',
    section: 'table-of-contents',
    ruleName: 'TOC Not Listed Within Itself',
    status: tocListsItself ? 'warning' : 'passed',
    explanation: tocListsItself
      ? 'The Table of Contents appears to list itself as an entry. Per UNLV guidelines, the Table of Contents does not need to be listed in the Table of Contents.'
      : 'The Table of Contents does not appear to list itself as an entry.',
    confidence: 0.65,
    pages: [tocPageIdx + 1],
    highlights: [],
    ruleText:
      'Table of Contents (required but does not need to be listed in Table of Contents).',
    suggestion: tocListsItself
      ? 'Remove the "Table of Contents" entry from the Table of Contents itself.'
      : undefined,
  });

  // ── 4. Required sections appear in TOC ────────────────────────────────────
  const missing = REQUIRED_IN_TOC.filter((sec) => !tocText.includes(sec));

  results.push({
    id: 'toc-required-sections',
    section: 'table-of-contents',
    ruleName: 'Required Sections Listed in TOC',
    status:
      missing.length === 0 ? 'passed' : missing.length <= 2 ? 'warning' : 'failed',
    explanation:
      missing.length === 0
        ? 'All expected front-matter and back-matter sections were found in the Table of Contents.'
        : `Section(s) not detected in the TOC: ${missing.map((s) => `"${s}"`).join(', ')}. These must be listed if present in the document.`,
    confidence: 0.65,
    pages: [tocPageIdx + 1],
    highlights: [],
    ruleText:
      'All required items from the organization list appear in Table of Contents.',
    suggestion:
      missing.length > 0
        ? 'Update the Table of Contents to include all required sections. In Word: right-click the TOC → "Update Field" → "Update entire table".'
        : undefined,
  });

  // ── 5. Chapter entries appear in TOC ──────────────────────────────────────
  const hasChapters = tocText.includes('chapter') || /chapter\s+\d/i.test(tocText);

  results.push({
    id: 'toc-chapters',
    section: 'table-of-contents',
    ruleName: 'Chapter Entries in TOC',
    status: hasChapters ? 'passed' : 'warning',
    explanation: hasChapters
      ? 'Chapter entries appear to be listed in the Table of Contents.'
      : 'No chapter entries detected in the Table of Contents. All chapters must be listed with their starting page numbers.',
    confidence: 0.65,
    pages: [tocPageIdx + 1],
    highlights: [],
    ruleText:
      'Major sections in the text are organized as either sections, numbered sections or chapters consistently between the Table of Contents and the text.',
    suggestion: !hasChapters
      ? 'Apply Word\'s "Heading 1" style to all chapter headings so they are automatically picked up by the Table of Contents.'
      : undefined,
  });

  // ── 6. Manual items ───────────────────────────────────────────────────────
  const manualItems = [
    {
      id: 'toc-heading-style-consistent',
      ruleName: 'TOC Heading Styles Consistent',
      ruleText:
        'Styles for the levels of headings and titles are consistent in font, size, casing, etc. throughout the Table of Contents.',
      suggestion:
        'Review the TOC for font and size inconsistencies across heading levels. Use Word\'s Heading styles (Heading 1, 2, 3) consistently to ensure uniformity.',
    },
    {
      id: 'toc-chapter-levels-consistent',
      ruleName: 'TOC Heading Levels Consistent Between Chapters',
      ruleText:
        'Heading levels used in the Table of Contents are consistent between chapters (i.e., if Chapter 2 uses subsections in the TOC, so do all other chapters with subheadings).',
      suggestion:
        'Ensure that all chapters show the same depth of subheadings in the TOC. Adjust the TOC level settings or your Heading style usage to be uniform across chapters.',
    },
    {
      id: 'toc-section-organization-consistent',
      ruleName: 'Section Organization Consistent (TOC vs. Text)',
      ruleText:
        'Major sections in the text are organized as either sections, numbered sections, or chapters consistently between the Table of Contents and the text.',
      suggestion:
        'Verify that if you use "Chapter 1" in the TOC, the text also reads "Chapter 1" — not "Section 1" or a bare title.',
    },
  ];

  for (const item of manualItems) {
    results.push({
      id: item.id,
      section: 'table-of-contents',
      ruleName: item.ruleName,
      status: 'manual',
      explanation: `Cannot be verified automatically. ${item.ruleText}`,
      confidence: 0,
      pages: [tocPageIdx + 1],
      highlights: [],
      ruleText: item.ruleText,
      suggestion: item.suggestion,
    });
  }

  return results;
}

function tocNotFoundStubs(): CheckResult[] {
  const stubs = [
    { id: 'toc-heading-label',            ruleName: 'TOC Heading: "Table of Contents"',    ruleText: 'Table of Contents is titled "Table of Contents".' },
    { id: 'toc-not-self-listed',          ruleName: 'TOC Not Listed Within Itself',         ruleText: 'TOC does not need to be listed in the TOC.' },
    { id: 'toc-required-sections',        ruleName: 'Required Sections Listed in TOC',       ruleText: 'All required items must appear in the TOC.' },
    { id: 'toc-chapters',                 ruleName: 'Chapter Entries in TOC',               ruleText: 'All chapters must be listed with page numbers.' },
    { id: 'toc-heading-style-consistent', ruleName: 'TOC Heading Styles Consistent',        ruleText: 'Heading styles must be consistent throughout the TOC.' },
    { id: 'toc-chapter-levels-consistent', ruleName: 'TOC Heading Levels Consistent Between Chapters', ruleText: 'Heading levels must be consistent between chapters.' },
    { id: 'toc-section-organization-consistent', ruleName: 'Section Organization Consistent', ruleText: 'Section organization must be consistent between TOC and text.' },
  ];
  return stubs.map((s) => ({
    ...s,
    section: 'table-of-contents' as const,
    status: 'manual' as const,
    explanation: 'Cannot check — no Table of Contents was found.',
    confidence: 0,
    pages: [],
    highlights: [],
  }));
}
