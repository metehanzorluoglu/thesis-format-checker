/**
 * mockData.ts – Demo analysis result shown before a PDF is uploaded.
 * Reflects the full UNLV checklist (Fall 2022) with realistic pass/fail/warning/manual mix.
 */

import type { AnalysisResult, CheckResult, SectionId } from '../types';

const C = (
  id: string,
  section: SectionId,
  ruleName: string,
  status: CheckResult['status'],
  explanation: string,
  pages: number[],
  ruleText: string,
  confidence: number,
  suggestion?: string,
  highlights: CheckResult['highlights'] = []
): CheckResult => ({
  id, section, ruleName, status, explanation, pages,
  ruleText, confidence, suggestion, highlights,
});

const CHECKS: CheckResult[] = [
  // ── Cover Page ────────────────────────────────────────────────────────────
  C('cover-exists',             'cover-page', 'Cover Page Present',                       'passed',  'A first page was found in the document.',                                                      [1],    'Cover page included.',                                     1.0),
  C('cover-no-page-number',     'cover-page', 'No Page Number on Cover',                  'failed',  '"1" detected near the bottom of the cover page. The cover page must not display a page number.',[1],   'Page is not numbered.',                                    0.85, 'In Word: check "Different First Page" in Header & Footer options, then delete the page number from the first-page footer.', [{ pageIndex: 0, x: 0.46, y: 0.93, width: 0.08, height: 0.025, color: 'red', label: 'Remove page number' }]),
  C('cover-title-all-caps',     'cover-page', 'Title in ALL CAPS',                        'passed',  'The prominent title text appears to be in all capital letters.',                               [1],    'Title is in all CAPS.',                                    0.75),
  C('cover-text-centered',      'cover-page', 'Cover Page Text Centered',                 'passed',  '91% of cover text appears horizontally centered.',                                             [1],    'Text centered on the page.',                               0.65),
  C('cover-by-keyword',         'cover-page', '"By" Before Student Name',                 'passed',  'The word "By" was detected on the cover page.',                                               [1],    'Title is followed by "By" on the next line and the student\'s legal name on the next.', 0.75),
  C('cover-graduate-college',   'cover-page', '"The Graduate College" Listed',             'passed',  '"The Graduate College" text was detected on the cover page.',                                 [1],    '"The Graduate College" listed under College/School name.',  0.85),
  C('cover-unlv-name',          'cover-page', 'University Name: "University of Nevada, Las Vegas"', 'passed', '"University of Nevada, Las Vegas" detected on the cover page.',                     [1],    'UNLV is listed as "University of Nevada, Las Vegas".',     0.80),
  C('cover-grad-date',          'cover-page', 'Graduation Date (Month & Year)',            'warning', 'A year was detected but no graduation month (December, May, or August) was found.',           [1],    'Date is listed as the last month of the semester (December, May, or August) with the correct year.', 0.72, 'Set the cover page date to: "December YYYY", "May YYYY", or "August YYYY".'),
  C('cover-partial-fulfillment','cover-page', 'Partial Fulfillment Statement',             'passed',  'Partial fulfillment / degree requirements statement detected on the cover page.',             [1],    'The required submission statement must be present.',        0.75),
  C('cover-font-matches-body',  'cover-page', 'Cover Page Font Matches Document',         'manual',  'Cannot be verified automatically. Confirm font family and size on the cover page match the body text.', [1], 'Text is the same font style and size as the rest of the document.', 0, 'Confirm font family and size on cover page matches body text (typically Times New Roman or Arial, 12 pt).'),
  C('cover-not-bolded',         'cover-page', 'Cover Page Text Not Bolded',               'manual',  'Cannot be verified automatically. Please confirm no text on the cover page is bolded.',       [1],    'Cover Page is not bolded.',                                0,  'Select all cover page text and remove bold formatting (Ctrl+B to toggle off).'),
  C('cover-non-title-single-spaced','cover-page','Non-Title Sections Single-Spaced on Cover','manual','Cannot be verified automatically. Please confirm all non-title text on the cover page is single-spaced.',[1], 'All sections besides the title are single-spaced.',      0,  'Select non-title text on the cover page and set line spacing to 1.0.'),
  C('cover-title-inverted-triangle','cover-page','Multi-line Title: Inverted Triangle Shape','manual','Cannot be verified automatically. If the title spans multiple lines, verify it forms an inverted triangle shape.',[1], 'If title is more than one line, it is an inverted triangle ▼.', 0, 'If your title spans multiple lines, adjust line breaks so each line is shorter than the one above.'),
  C('cover-degrees-listed',     'cover-page', 'Previous Degrees Listed Under Name',       'manual',  'Cannot be verified automatically. Please confirm previous degrees are listed under your name on the cover page.', [1], 'Previous degrees listed under name.', 0, 'List your previous degrees below your name using the format: Degree abbreviation, Institution, Year.'),
  C('cover-correct-degree',     'cover-page', 'Correct Degree Title',                     'manual',  'Cannot be verified automatically. Please confirm the degree title matches your program.',     [1],    'Correct degree title listed.',                             0,  'Verify the degree title on your cover page matches exactly what is listed in your degree-granting program.'),
  C('cover-dept-school-block',  'cover-page', 'Department/School/Graduate College as Single Block','manual','Cannot be verified automatically. Please confirm these items appear as a single centered block.',[1],'Department, School/College, and The Graduate College are formatted as a single block of text.', 0, 'Group your department, school/college, and "The Graduate College" as adjacent, centered lines.'),
  C('cover-title-spelling',     'cover-page', 'Title Spelling Verified',                  'manual',  'Please copy/paste the title into a spell-checker to verify spelling.',                        [1],    'Copy/Paste document title into Word to check for spelling errors.', 0, 'Copy the title text and paste it into a spell-checker before submission.'),

  // ── Table of Contents ─────────────────────────────────────────────────────
  C('toc-exists',               'table-of-contents', 'Table of Contents Present',         'passed',  'Table of Contents detected on page 5.',                                                       [5],    'Table of Contents is present in the document.',           0.85),
  C('toc-heading-label',        'table-of-contents', 'TOC Heading: "Table of Contents"',  'passed',  'The heading reads "TABLE OF CONTENTS". Accepted by UNLV templates; ensure it matches other major headings.', [5], 'Table of Contents is titled "Table of Contents".',       0.80),
  C('toc-not-self-listed',      'table-of-contents', 'TOC Not Listed Within Itself',      'passed',  'The Table of Contents does not appear to list itself.',                                       [5],    'Table of Contents does not need to be listed in the Table of Contents.', 0.65),
  C('toc-required-sections',    'table-of-contents', 'Required Sections Listed in TOC',   'warning', '"curriculum vitae" was not detected in the Table of Contents. It must be included.',          [5],    'All required items from the organization list appear in Table of Contents.', 0.65, 'Update the Table of Contents to include the Curriculum Vitae entry.'),
  C('toc-chapters',             'table-of-contents', 'Chapter Entries in TOC',            'passed',  'Chapter entries appear to be listed in the Table of Contents.',                              [5],    'Major sections organized consistently between TOC and text.', 0.65),
  C('toc-heading-style-consistent','table-of-contents','TOC Heading Styles Consistent',   'manual',  'Cannot verify font/size consistency across TOC heading levels automatically.',               [5],    'Styles for the levels of headings and titles are consistent in font, size, casing, etc.', 0, 'Review the TOC for font and size inconsistencies. Use Word Heading styles consistently.'),
  C('toc-chapter-levels-consistent','table-of-contents','TOC Heading Levels Consistent Between Chapters','manual','Cannot verify heading level consistency between chapters automatically.',       [5],    'Heading levels in TOC are consistent between chapters.',  0, 'Ensure all chapters show the same depth of subheadings in the TOC.'),
  C('toc-section-organization-consistent','table-of-contents','Section Organization Consistent (TOC vs. Text)','manual','Cannot verify section organization consistency automatically.',           [5],    'Major sections organized consistently between TOC and text.', 0, 'Verify that "Chapter 1" in the TOC matches "Chapter 1" in the text — not "Section 1".'),

  // ── Document Order ────────────────────────────────────────────────────────
  C('order-abstract-before-toc','document-order', 'Abstract Before Table of Contents',    'passed',  'Abstract (page 3) precedes Table of Contents (page 5).',                                     [3],    'Abstract (iii) appears before Table of Contents.',        0.80),
  C('order-toc-before-chapters','document-order', 'Table of Contents Before Chapters',    'passed',  'TOC (page 5) precedes chapters starting on page 12.',                                        [5],    'Table of Contents appears before the main text.',         0.75),
  C('order-lists-before-chapters','document-order','Lists of Tables/Figures in Front Matter','passed','Lists of Tables and Figures appear before the main chapters.',                              [8,10], 'List of Tables / List of Figures appear in front matter before main text.', 0.75),
  C('order-refs-before-cv',     'document-order', 'References Before Curriculum Vitae',   'failed',  'No Curriculum Vitae section detected. Cannot verify References precede the CV.',             [],     'Bibliography/References appears before Curriculum Vitae.',0.80, 'Add a Curriculum Vitae section after the References.'),
  C('order-cv-last',            'document-order', 'Curriculum Vitae Is Last Section',     'failed',  'No "Curriculum Vitae" section detected. It is required as the final section.',               [],     'Curriculum Vitae (required) is the last item in the document.', 0.80, 'Add a Curriculum Vitae section as the very last section of your document.'),

  // ── Margins ───────────────────────────────────────────────────────────────
  C('margins-left',   'margins', '1″ Left Margin',   'passed',  'Left margin appears ≥ 1″ (~1.02″ minimum detected across sampled pages).',    [],     '1" margin on the left for all pages.',   0.70),
  C('margins-right',  'margins', '1″ Right Margin',  'warning', 'Right margin may be too narrow (~0.82″ detected). 3 page(s) flagged.',        [14,22,37], '1" margin on the right for all pages.', 0.70, 'Layout → Margins → Custom Margins → set right to 1.0″.'),
  C('margins-top',    'margins', '1″ Top Margin',    'passed',  'Top margin appears ≥ 1″ (~1.01″ minimum detected).',                          [],     '1" margin on the top for all pages.',    0.70),
  C('margins-bottom', 'margins', '1″ Bottom Margin', 'passed',  'Bottom margin appears ≥ 1″ (~1.00″ minimum detected).',                       [],     '1" margin on the bottom for all pages.', 0.70),
  C('margins-heading-start-consistent','margins','Chapter/Section Titles Start at Same Point','passed','4 heading(s) detected. Vertical start positions are consistent (variance ≤ 12 pt).', [],  'All chapters and major section titles start at the same point on the page.', 0.65),

  // ── Page Numbers ──────────────────────────────────────────────────────────
  C('pgnum-cover-none',      'page-numbers', 'No Page Number on Cover',                   'failed',  'Page number "1" found on the cover page.',                                                    [1],    'No page number on Cover Page.',  0.85, 'Suppress page numbering on the first page using "Different First Page" in Word.', [{ pageIndex: 0, x: 0.46, y: 0.93, width: 0.08, height: 0.025, color: 'red', label: 'Remove page number' }]),
  C('pgnum-present-on-body', 'page-numbers', 'Page Numbers Present on Body Pages',        'passed',  'Page numbers detected on 10/10 sampled body pages.',                                         [12,13],'Page numbers are used.',         0.75),
  C('pgnum-placement',       'page-numbers', 'Page Numbers at Bottom Center',             'passed',  'All detected page numbers appear at the bottom center.',                                      [],     'All page numbers are bottom center.', 0.75),
  C('pgnum-roman-front',     'page-numbers', 'Front Matter: Lowercase Roman Numerals',    'passed',  'Front-matter pages appear to use lowercase Roman numerals.',                                  [],     'All front materials after abstract but before chapter 1 use lowercase Roman numerals.', 0.75),
  C('pgnum-abstract-iii',    'page-numbers', 'Abstract Starts at Page iii',              'passed',  'The Abstract page number is "iii" as required.',                                              [3],    'Abstract starts on page iii.',   0.78),
  C('pgnum-arabic-main',     'page-numbers', 'Main Text: Arabic Numerals Starting at 1', 'passed',  'Main text begins with Arabic page "1" on document page 12.',                                 [12],   'Arabic numerals start on first page of first chapter beginning with 1.', 0.82),
  C('pgnum-no-blank-pages',  'page-numbers', 'No Blank Pages',                           'warning', '2 blank page(s) detected at pages 11 and 41. Blank pages are not permitted.',                [11,41],'No blank pages found in the document.', 0.80, 'Delete blank pages. In Word: turn on Show Formatting Marks (¶) to find and remove extra page breaks.'),

  // ── Tables ────────────────────────────────────────────────────────────────
  C('tables-detected',       'tables', 'Tables Present & Captioned',                      'passed',  '8 table caption(s) detected (e.g., "Table 1. Demographic Data").',                           [15,22,31], 'All tables are numbered. All tables have titles.', 0.80),
  C('tables-list-required',  'tables', 'List of Tables Required (5+ Tables)',             'passed',  '8 tables detected and a "List of Tables" page is present.',                                  [8],    'List of Tables included in the document and Table of Contents.', 0.82),
  C('tables-numbering',      'tables', 'Table Numbering Sequential',                      'passed',  'Table captions appear to be numbered sequentially.',                                          [],     'All tables are numbered consecutively.', 0.72),
  C('tables-list-heading-matches-toc','tables','List of Tables Heading Matches TOC Style','passed',  'List of Tables heading style appears consistent with the Table of Contents heading.',         [8],    'Heading and spacing of List of Tables matches Table of Contents.', 0.60),
  C('tables-ellipsis-consistency','tables','Ellipsis Style Consistent (TOC ↔ List of Tables)','passed','Both the Table of Contents and List of Tables use dot leaders — consistent.',              [8],    'If ellipses are used in TOC then ellipses are used in List of Tables and vice versa.', 0.65),
  C('tables-delineated',     'tables', 'Tables Clearly Delineated',                      'manual',  'Cannot verify visual separation automatically. Confirm each table has clear whitespace or borders from surrounding text.', [15,22], 'Tables are clearly delineated from the text on all sides.', 0, 'Ensure clear white space or a border separates each table from the body text.'),
  C('tables-fit-page',       'tables', 'Tables Fit on One Page (or Neatly Split)',        'manual',  'Cannot verify table page-fitting from text extraction. Manually confirm tables fit on one page or are neatly split.', [15,22], 'All tables smaller than one page are embedded on one page or in the appendix.', 0, 'Review each table to verify it fits on one page or is split at a logical row boundary.'),
  C('tables-landscape',      'tables', 'Landscape Tables Have Landscape Page Orientation','manual',  'Cannot detect page orientation from text extraction. If any table uses landscape, verify the full page is landscape with a bottom-center page number.', [], 'Items formatted in landscape are on a landscape page with page number bottom center.', 0, 'In Word: select the table → Page Layout → Orientation → Landscape.'),

  // ── Figures ───────────────────────────────────────────────────────────────
  C('figures-detected',      'figures', 'Figures Present & Captioned',                    'passed',  '12 figure caption(s) detected (e.g., "Figure 1. Study Flowchart").',                         [18,24,35],'All figures are numbered. All figures have titles.', 0.80),
  C('figures-list-required', 'figures', 'List of Figures Required (5+ Figures)',          'passed',  '12 figures detected and a "List of Figures" page is present.',                               [10],   'List of Figures included in the document and Table of Contents.', 0.82),
  C('figures-numbering',     'figures', 'Figure Numbering Sequential',                    'warning', 'Figure numbers: [1, 2, 4, 5, 6…]. A gap at Figure 3 may indicate a numbering issue.',       [],     'All figures are numbered consecutively.', 0.72, 'Review all figure captions to ensure consecutive numbering without gaps.'),
  C('figures-list-heading-matches-toc','figures','List of Figures Heading Matches TOC Style','passed','List of Figures heading style appears consistent with the Table of Contents heading.',       [10],   'Heading and spacing of List of Figures matches Table of Contents.', 0.60),
  C('figures-ellipsis-consistency','figures','Ellipsis Style Consistent (TOC ↔ List of Figures)','passed','Both the Table of Contents and List of Figures use dot leaders — consistent.',          [10],   'If ellipses are used in TOC then ellipses are used in List of Figures and vice versa.', 0.65),
  C('figures-delineated',    'figures', 'Figures Clearly Delineated',                    'manual',  'Cannot verify visual separation automatically. Confirm each figure has clear whitespace from surrounding text.', [18,24], 'Figures are clearly delineated from the text on all sides.', 0, 'Ensure clear white space separates each figure from the body text.'),
  C('figures-fit-page',      'figures', 'Figures Embedded on a Single Page',              'manual',  'Cannot verify from text extraction. Manually confirm all figures fit on a single page or are in the appendix.', [18,24], 'All figures are embedded on a single page or in the appendix.', 0, 'If a figure is too large for one page, move it to an appendix or resize it.'),
  C('figures-landscape',     'figures', 'Landscape Figures Have Landscape Page Orientation','manual','Cannot detect page orientation from text extraction. Verify any landscape figure is on a full landscape page with bottom-center page number.', [], 'Items formatted in landscape are on a landscape page.', 0, 'In Word: select the figure page → Page Layout → Orientation → Landscape.'),

  // ── Curriculum Vitae ──────────────────────────────────────────────────────
  C('cv-exists',           'curriculum-vitae', 'Curriculum Vitae Section Present',        'failed',  'No "Curriculum Vitae" section detected. A CV is required as the final section.',              [],     'Curriculum Vitae (required) — last item in document.',    0.85, 'Add a "Curriculum Vitae" section as the very last section of your document.'),
  C('cv-heading-exact',    'curriculum-vitae', 'CV Heading Labeled "Curriculum Vitae"',   'manual',  'Cannot check — no Curriculum Vitae section found.',                                           [],     'Labeled "Curriculum Vitae".',                             0),
  C('cv-is-last',          'curriculum-vitae', 'CV is Last Section',                      'manual',  'Cannot check — no Curriculum Vitae section found.',                                           [],     'Last item in document.',                                  0),
  C('cv-in-toc',           'curriculum-vitae', 'CV Listed in Table of Contents',          'manual',  'Cannot check — no Curriculum Vitae section found.',                                           [],     'Listed in Table of Contents.',                            0),
  C('cv-numbered-sequence','curriculum-vitae', 'CV Page Numbers in Sequence',             'manual',  'Cannot check — no Curriculum Vitae section found.',                                           [],     'Numbered in sequence with the rest of the document.',     0),
  C('cv-no-personal-info', 'curriculum-vitae', 'No Personal Address/Phone in CV',         'manual',  'Cannot check — no Curriculum Vitae section found.',                                           [],     'Does not include personal address/telephone information.',0, 'Remove any personal home address or phone number from the CV.'),
  C('cv-contact-info',     'curriculum-vitae', 'CV Includes Contact Information',         'manual',  'Cannot check — no Curriculum Vitae section found.',                                           [],     'Provides some form of contact information.',              0, 'Add a permanent email or academic profile URL to your CV.'),

  // ── Text Rules ────────────────────────────────────────────────────────────
  C('text-no-editing-marks','text', 'No Editing Marks Present',                           'manual',  'Track changes and comments cannot be detected from the PDF text layer. Please verify all changes are accepted and comments deleted before submission.', [], 'No editing marks present in text.', 0, 'In Word: Review → Accept All Changes → Delete All Comments. Re-export to PDF.'),
  C('text-no-headers',      'text', 'No Running Headers',                                 'warning', 'Possible running header "smith, j. 2024" detected on ≥15 body pages. Running headers are not permitted.', [12,13,14,15,16], 'No headers.', 0.65, 'In Word: Insert → Header & Footer → click in header area → select all → delete.'),
  C('text-no-footers',      'text', 'No Running Footers (Except Page Numbers)',           'passed',  'No unexpected repeating footer text detected.',                                               [],     'No footers.',                                             0.62),
  C('text-chapters-new-page','text','Chapters & Appendices Start on New Pages',           'passed',  '5 chapter/appendix heading(s) detected; each appears near the top of its page.',            [],     'All chapters and appendices should start on a new page.',  0.70),
  C('text-color-black',     'text', 'All Body Text in Black',                             'manual',  'Text color cannot be verified from PDF text extraction. Please confirm all body text is black.', [], 'All text (except figures/images/appendices) is in black.', 0, 'In Word: Ctrl+A → Home → Font Color → Automatic (black).'),
  C('text-double-spacing',  'text', 'Body Text Double-Spaced',                            'passed',  'Median line-gap is ~28 pt, consistent with double spacing (≥22 pt expected).',               [],     'All sections are double-spaced (exceptions: captions, footnotes, long quotations, bibliographic references, table/figure titles, inserted materials, CV).', 0.65),

  // ── Font & Headings ───────────────────────────────────────────────────────
  C('font-family-consistency', 'font', 'One Font Family Throughout',                      'passed',  'Single font family "timesnewroman" detected (~89% of body text). ✓',                         [],     'Font style consistent throughout document (only one font, e.g., Times New Roman, Garamond, Arial).', 0.72),
  C('font-size-body',          'font', 'Body Font Size Consistent (10–12 pt)',            'passed',  'Most common body font size is 12 pt (84% of text items). Within the 10–12 pt range.',        [],     'Font size consistent throughout document text.',           0.74),
  C('font-heading-consistency','font', 'Chapter Titles & Headings Consistent',            'passed',  '3 distinct heading font size(s) and 1 font family detected — consistent with a standard heading hierarchy.', [], 'Chapter titles and headings are the same size, font, justification, and style.', 0.67),
  C('font-heading-justification','font','Heading Justification Consistent',               'manual',  'Text justification cannot be determined from PDF text extraction. Manually verify all chapter headings use the same alignment.', [], 'Chapter titles and headings are the same size, font, justification, and style.', 0, 'Use Word\'s "Heading" styles to enforce consistent alignment automatically.'),
];

// ── Build sections ────────────────────────────────────────────────────────────

const SECTION_ORDER: SectionId[] = [
  'cover-page','table-of-contents','document-order','margins',
  'page-numbers','tables','figures','curriculum-vitae','text','font',
];

const SECTION_LABELS: Record<SectionId, string> = {
  'cover-page':        'Cover Page',
  'table-of-contents': 'Table of Contents',
  'document-order':    'Document Order',
  'margins':           'Margins',
  'page-numbers':      'Page Numbers',
  'tables':            'Tables',
  'figures':           'Figures',
  'curriculum-vitae':  'Curriculum Vitae',
  'text':              'Text Rules',
  'font':              'Font & Headings',
};

function buildSections(checks: CheckResult[]) {
  return SECTION_ORDER.map((id) => {
    const sc = checks.filter((c) => c.section === id);
    return {
      id, label: SECTION_LABELS[id], checks: sc,
      passCount:    sc.filter((c) => c.status === 'passed').length,
      failCount:    sc.filter((c) => c.status === 'failed').length,
      warningCount: sc.filter((c) => c.status === 'warning').length,
      manualCount:  sc.filter((c) => c.status === 'manual').length,
    };
  });
}

function calcScore(checks: CheckResult[]): number {
  const v = checks.filter((c) => c.status !== 'manual');
  if (v.length === 0) return 100;
  const passed   = v.filter((c) => c.status === 'passed').length;
  const warnings = v.filter((c) => c.status === 'warning').length;
  return Math.round(((passed + warnings * 0.5) / v.length) * 100);
}

export const MOCK_RESULT: AnalysisResult = {
  fileName: 'Smith_Thesis_Draft.pdf',
  totalPages: 142,
  sections: buildSections(CHECKS) as AnalysisResult['sections'],
  allChecks: CHECKS,
  score: calcScore(CHECKS),
  timestamp: new Date().toISOString(),
};
