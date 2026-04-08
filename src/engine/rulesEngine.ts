/**
 * rulesEngine.ts – Orchestrates all format checks and produces an AnalysisResult.
 */

import type { AnalysisResult, CheckResult, DocumentOptions, SectionId, SectionResult } from '../types';
import type { DocumentData } from '../types';
import { checkCoverPage } from './rules/coverPage';
import { checkTableOfContents } from './rules/tableOfContents';
import { checkDocumentOrder } from './rules/documentOrder';
import { checkMargins } from './rules/margins';
import { checkPageNumbers } from './rules/pageNumbers';
import { checkTables, checkFigures } from './rules/tablesAndFigures';
import { checkCurriculumVitae } from './rules/curriculumVitae';
import { checkTextRules } from './rules/textRules';
import { checkFontRules } from './rules/fontRules';

// ── Section metadata ──────────────────────────────────────────────────────────

export const SECTION_LABELS: Record<SectionId, string> = {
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

const SECTION_ORDER: SectionId[] = [
  'cover-page',
  'table-of-contents',
  'document-order',
  'margins',
  'page-numbers',
  'tables',
  'figures',
  'curriculum-vitae',
  'text',
  'font',
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function groupBySection(checks: CheckResult[]): SectionResult[] {
  const map = new Map<SectionId, CheckResult[]>();

  for (const check of checks) {
    if (!map.has(check.section)) map.set(check.section, []);
    map.get(check.section)!.push(check);
  }

  return SECTION_ORDER.filter((id) => map.has(id)).map((id) => {
    const sectionChecks = map.get(id)!;
    return {
      id,
      label: SECTION_LABELS[id],
      checks: sectionChecks,
      passCount:    sectionChecks.filter((c) => c.status === 'passed').length,
      failCount:    sectionChecks.filter((c) => c.status === 'failed').length,
      warningCount: sectionChecks.filter((c) => c.status === 'warning').length,
      manualCount:  sectionChecks.filter((c) => c.status === 'manual').length,
    };
  });
}

/**
 * Score = (passed + 0.5×warning) / (passed + warning + failed), ignoring manual items.
 * Returns 0–100.
 */
function calculateScore(checks: CheckResult[]): number {
  const verifiable = checks.filter((c) => c.status !== 'manual');
  if (verifiable.length === 0) return 100;

  const passed   = verifiable.filter((c) => c.status === 'passed').length;
  const warnings = verifiable.filter((c) => c.status === 'warning').length;

  return Math.round(((passed + warnings * 0.5) / verifiable.length) * 100);
}

// ── Main entry ────────────────────────────────────────────────────────────────

export async function runAnalysis(doc: DocumentData, options: DocumentOptions): Promise<AnalysisResult> {
  // Run all rule groups (synchronous heuristics)
  const allChecks: CheckResult[] = [
    ...checkCoverPage(doc, options),
    ...checkTableOfContents(doc, options),
    ...checkDocumentOrder(doc, options),
    ...checkMargins(doc, options),
    ...checkPageNumbers(doc, options),
    ...checkTables(doc, options),
    ...checkFigures(doc, options),
    ...checkCurriculumVitae(doc, options),
    ...checkTextRules(doc, options),
    ...checkFontRules(doc, options),
  ];

  const sections = groupBySection(allChecks);
  const score    = calculateScore(allChecks);

  return {
    fileName:   doc.fileName,
    totalPages: doc.totalPages,
    sections,
    allChecks,
    score,
    timestamp:  new Date().toISOString(),
  };
}
