/**
 * curriculumVitae.ts – Curriculum Vitae section checks.
 *
 * Official checklist items:
 *  ✓ Labeled "Curriculum Vitae"
 *  ✓ Last item in document
 *  ✓ Listed in Table of Contents
 *  ✓ Numbered in sequence with the rest of the document
 *  M  Does not include personal address/telephone (UNLV info is fine)
 *  M  Provides some form of contact information
 */

import type { CheckResult, DocumentData, DocumentOptions, Highlight } from '../../types';
import { findTOCPage } from './tableOfContents';

const CV_PATTERN = /^\s*curriculum\s+vitae\s*$/i;

export function checkCurriculumVitae(doc: DocumentData, _options: DocumentOptions): CheckResult[] {
  const results: CheckResult[] = [];

  // ── Find the TOC page first (needed for cv-in-toc and CV page detection) ──
  const tocPageIdx = findTOCPage(doc);
  // Skip the TOC span when searching for the real CV heading so we don't
  // mistake the "Curriculum Vitae ... 145" TOC entry for the actual CV page.
  const MAX_TOC_SPAN = 14;

  // ── Find the CV page ──────────────────────────────────────────────────────
  let cvPageIdx = -1;
  let cvItem: { text: string; x: number; y: number; width: number; height: number } | null = null;

  for (const page of doc.pages) {
    // Skip pages that are part of the TOC (TOC heading page + next 14 pages)
    if (tocPageIdx !== -1 && page.pageIndex <= tocPageIdx + MAX_TOC_SPAN) continue;

    for (const item of page.textItems) {
      // Also require the heading to be in the top 55 % of its page
      if (CV_PATTERN.test(item.text) && item.y > page.height * 0.45) {
        cvPageIdx = page.pageIndex;
        cvItem = item;
        break;
      }
    }
    if (cvPageIdx !== -1) break;
  }

  // ── 1. CV exists ──────────────────────────────────────────────────────────
  results.push({
    id: 'cv-exists',
    section: 'curriculum-vitae',
    ruleName: 'Curriculum Vitae Section Present',
    status: cvPageIdx !== -1 ? 'passed' : 'failed',
    explanation:
      cvPageIdx !== -1
        ? `Curriculum Vitae section found on page ${cvPageIdx + 1}.`
        : 'No "Curriculum Vitae" section detected. A CV is required as the final section of every UNLV thesis/dissertation.',
    confidence: 0.85,
    pages: cvPageIdx !== -1 ? [cvPageIdx + 1] : [],
    highlights: [],
    ruleText: 'Curriculum Vitae (required) — last item in document.',
    suggestion:
      cvPageIdx === -1
        ? 'Add a "Curriculum Vitae" section as the very last section of your document, after the References/Bibliography.'
        : undefined,
  });

  if (cvPageIdx === -1) {
    // Stub remaining checks when no CV found
    [
      { id: 'cv-heading-exact',   ruleName: 'CV Heading Labeled "Curriculum Vitae"', ruleText: 'Labeled "Curriculum Vitae" (exact).' },
      { id: 'cv-is-last',         ruleName: 'CV is Last Section',                    ruleText: 'Last item in document.' },
      { id: 'cv-in-toc',          ruleName: 'CV Listed in Table of Contents',         ruleText: 'Listed in Table of Contents.' },
      { id: 'cv-numbered-sequence', ruleName: 'CV Page Numbers in Sequence',          ruleText: 'Numbered in sequence with the rest of the document.' },
      { id: 'cv-no-personal-info', ruleName: 'No Personal Address/Phone in CV',       ruleText: 'Does not include personal address/telephone information.' },
      { id: 'cv-contact-info',    ruleName: 'CV Includes Contact Information',        ruleText: 'Provides some form of contact information.' },
    ].forEach((s) =>
      results.push({
        ...s,
        section: 'curriculum-vitae',
        status: 'manual',
        explanation: 'Cannot check — no Curriculum Vitae section found.',
        confidence: 0,
        pages: [],
        highlights: [],
      })
    );
    return results;
  }

  const cvPage = doc.pages[cvPageIdx];

  // ── 2. Heading labeled exactly "Curriculum Vitae" ─────────────────────────
  const headingText = cvItem?.text.trim() ?? '';
  const headingCorrect = headingText.toLowerCase() === 'curriculum vitae';

  const headingHL: Highlight[] =
    cvItem && !headingCorrect
      ? [{
          pageIndex: cvPageIdx,
          x: cvItem.x / cvPage.width,
          y: (cvPage.height - cvItem.y - cvItem.height) / cvPage.height,
          width:  Math.max(cvItem.width  / cvPage.width,  0.25),
          height: Math.max(cvItem.height / cvPage.height, 0.02),
          color: 'yellow',
          label: 'Check heading label',
        }]
      : [];

  results.push({
    id: 'cv-heading-exact',
    section: 'curriculum-vitae',
    ruleName: 'CV Heading Labeled "Curriculum Vitae"',
    status: headingCorrect ? 'passed' : 'warning',
    explanation: headingCorrect
      ? 'The section is labeled "Curriculum Vitae" as required.'
      : `The section heading "${headingText}" may not match the required label "Curriculum Vitae". Do not abbreviate as "CV" or "Vita".`,
    confidence: 0.82,
    pages: [cvPageIdx + 1],
    highlights: headingHL,
    ruleText: 'Labeled "Curriculum Vitae".',
    suggestion: !headingCorrect
      ? 'Change the section heading to "Curriculum Vitae" spelled out in full. Do not use the abbreviation "CV" or "Vita".'
      : undefined,
  });

  // ── 3. CV is the last section ─────────────────────────────────────────────
  const MAJOR_SECTION = /^\s*(chapter|appendix|references|bibliography|abstract|introduction|conclusion)\s*/i;
  const sectionsAfterCV = doc.pages.slice(cvPageIdx + 1).flatMap((p) =>
    p.textItems.filter((t) => MAJOR_SECTION.test(t.text))
  );

  results.push({
    id: 'cv-is-last',
    section: 'curriculum-vitae',
    ruleName: 'CV is Last Section',
    status: sectionsAfterCV.length === 0 ? 'passed' : 'failed',
    explanation:
      sectionsAfterCV.length === 0
        ? `Curriculum Vitae on page ${cvPageIdx + 1} appears to be the last major section.`
        : `Section(s) found after the CV: "${sectionsAfterCV[0].text.trim()}". The CV must be the very last item in the document.`,
    confidence: 0.78,
    pages: [cvPageIdx + 1],
    highlights: [],
    ruleText: 'Last item in document.',
    suggestion: sectionsAfterCV.length > 0
      ? 'Move the Curriculum Vitae to after all other sections so it is the final section of the document.'
      : undefined,
  });

  // ── 4. CV listed in Table of Contents ────────────────────────────────────
  // Scan up to MAX_TOC_SPAN pages after the TOC heading page so multi-page
  // TOCs (e.g. spanning pages v–viii) are fully covered.
  let cvInTOC = false;

  if (tocPageIdx !== -1) {
    const tocText = doc.pages
      .slice(tocPageIdx, Math.min(tocPageIdx + MAX_TOC_SPAN, doc.pages.length))
      .flatMap((p) => p.textItems)
      .map((t) => t.text.toLowerCase())
      .join(' ');
    cvInTOC = tocText.includes('curriculum vitae');
  }

  results.push({
    id: 'cv-in-toc',
    section: 'curriculum-vitae',
    ruleName: 'CV Listed in Table of Contents',
    status:
      tocPageIdx === -1 ? 'manual'
      : cvInTOC ? 'passed'
      : 'failed',
    explanation:
      tocPageIdx === -1
        ? 'No Table of Contents detected; cannot verify CV is listed.'
        : cvInTOC
        ? 'The Curriculum Vitae appears in the Table of Contents.'
        : 'The Curriculum Vitae does not appear in the Table of Contents. It must be included with its correct page number.',
    confidence: tocPageIdx !== -1 ? 0.82 : 0,
    pages: tocPageIdx !== -1 ? [tocPageIdx + 1] : [],
    highlights: [],
    ruleText: 'Listed in Table of Contents.',
    suggestion: tocPageIdx !== -1 && !cvInTOC
      ? 'Update the Table of Contents to include the Curriculum Vitae entry with the correct page number.'
      : undefined,
  });

  // ── 5. CV page numbers are in sequence ───────────────────────────────────
  // Find the page number on the CV page and compare to the preceding page's number
  const ARABIC = /^\d+$/;

  function findPageNum(page: typeof cvPage): number | null {
    const bottomZone = page.height * 0.12;
    const candidates = page.textItems.filter(
      (t) => t.y < bottomZone && ARABIC.test(t.text.trim()) && t.text.trim().length <= 4
    );
    if (candidates.length === 0) return null;
    return parseInt(candidates[0].text.trim(), 10);
  }

  const cvPageNum = findPageNum(cvPage);
  let precedingPageNum: number | null = null;

  // Look at the page just before the CV page
  if (cvPageIdx > 0) {
    for (let i = cvPageIdx - 1; i >= Math.max(0, cvPageIdx - 5); i--) {
      const n = findPageNum(doc.pages[i]);
      if (n !== null) { precedingPageNum = n; break; }
    }
  }

  const sequenceOk =
    cvPageNum === null || precedingPageNum === null ||
    cvPageNum === precedingPageNum + 1;

  results.push({
    id: 'cv-numbered-sequence',
    section: 'curriculum-vitae',
    ruleName: 'CV Page Numbers in Sequence',
    status:
      cvPageNum === null ? 'manual'
      : sequenceOk ? 'passed'
      : 'warning',
    explanation:
      cvPageNum === null
        ? 'Could not detect a page number on the CV page. Please verify the CV is numbered in sequence with the rest of the document.'
        : sequenceOk
        ? `CV page number ${cvPageNum} follows in sequence from the preceding page (${precedingPageNum ?? '?'}).`
        : `CV page number ${cvPageNum} does not directly follow the preceding detected page number (${precedingPageNum}). The CV must be numbered in sequence with the rest of the document.`,
    confidence: cvPageNum !== null ? 0.70 : 0,
    pages: [cvPageIdx + 1],
    highlights: [],
    ruleText: 'Numbered in sequence with the rest of the document.',
    suggestion: !sequenceOk
      ? 'Ensure the CV section does not restart page numbering. It should continue the Arabic numeral sequence from the rest of the document.'
      : undefined,
  });

  // ── 6 & 7. Manual items ───────────────────────────────────────────────────
  results.push({
    id: 'cv-no-personal-info',
    section: 'curriculum-vitae',
    ruleName: 'No Personal Address/Phone in CV',
    status: 'manual',
    explanation:
      'Cannot reliably detect personal address or phone numbers automatically. Please verify the CV does not include a personal home address or personal phone number. UNLV institutional contact information is acceptable.',
    confidence: 0,
    pages: [cvPageIdx + 1],
    highlights: [],
    ruleText:
      'Does not include personal address/telephone information (UNLV information is fine).',
    suggestion:
      'Remove any personal home address, personal phone number, or personal email address from the CV. You may keep UNLV office/department contact details.',
  });

  results.push({
    id: 'cv-contact-info',
    section: 'curriculum-vitae',
    ruleName: 'CV Includes Contact Information',
    status: 'manual',
    explanation:
      'Please verify that the CV includes some form of professional contact information (e.g., a non-UNLV email address or academic profile link) so peers and other researchers can reach you. UNLV email addresses expire 2–3 years after graduation.',
    confidence: 0,
    pages: [cvPageIdx + 1],
    highlights: [],
    ruleText:
      'Provides some form of contact information so peers and other researchers can contact individuals regarding their work. A non-UNLV email is encouraged because UNLV email access expires 2–3 years after graduation.',
    suggestion:
      'Add a permanent, non-institutional email address or professional profile URL (e.g., ResearchGate, LinkedIn, ORCID) to your CV so colleagues can contact you after graduation.',
  });

  return results;
}
