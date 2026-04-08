# UNLV Thesis Format Checker

An open-source, browser-based tool for automated preliminary format review of UNLV thesis and dissertation PDFs. It checks your document against the official **UNLV Graduate Thesis and Dissertation Format Review Checklist (2022)**, highlights issues directly on the rendered PDF, and exports a detailed PDF report.

> **Disclaimer:** This tool provides an automated preliminary format review based on the UNLV formatting checklist. Final approval depends on official manual review by the UNLV Graduate College.

**Built by Metehan Zorluoglu** — Department of Electrical and Computer Engineering, University of Nevada, Las Vegas.

**Reference checklist:** [UNLV Graduate Thesis and Dissertation Format Review Checklist (2022)](https://www.unlv.edu/sites/default/files/media/document/2022-09/Graduate-ThesisandDissertationFormatReviewChecklist.pdf)

---

## Privacy

Your PDF is **never uploaded or sent to any server.** All parsing and analysis runs entirely inside your browser using [pdfjs-dist](https://github.com/mozilla/pdf.js). Nothing is stored, logged, or tracked.

---

## Features

- **Pre-analysis dialog** — confirms whether your PDF includes a cover page and/or copyright page so page-number checks are accurate
- **Interactive side-by-side viewer** — renders your PDF next to the checklist; clicking a result jumps to the relevant page with color-coded highlight overlays (red = violation, yellow = warning)
- **Compliance score (0–100)** — weighted by rule severity, excluding rules that require manual review
- **Export PDF report** — opens a print-ready report in a new tab; use the browser's *Save as PDF* to download it
- **Keyboard & scroll navigation** — arrow keys and mouse wheel navigate pages in the viewer
- **Demo mode** — a sample result loads before you upload a file so you can explore the interface immediately

---

## What It Checks

Each rule maps directly to a line item in the official UNLV checklist. Results are marked **Passed**, **Failed**, **Warning**, or **Needs Manual Review**.

| Section | Checks |
|---|---|
| **Cover Page** | Required fields present (title, author, degree, department, university name, graduation date, partial fulfillment statement) |
| **Page Numbers** | Roman numerals on front matter, Arabic on body; cover page unnumbered; correct starting pages; bottom-center placement |
| **Margins** | 1-inch margins on all sides (≥ 1.25 in left for binding); chapter titles start at consistent point |
| **Document Order** | Correct sequence: Cover → Abstract → TOC → Lists of Tables/Figures → Chapters → Appendix → References → CV |
| **Table of Contents** | Heading labeled "Table of Contents", required sections listed, TOC not self-listed, chapter entries present |
| **Tables & Figures** | List of Tables / List of Figures present (required when ≥ 5), captions detected, sequential numbering, heading style matches TOC |
| **Text Rules** | No running headers or footers, chapters and appendices start on new pages, body text double-spaced |
| **Font & Headings** | Single font family throughout, body size 10–12 pt, heading sizes and fonts consistent |
| **Curriculum Vitae** | Present as the last section, labeled "Curriculum Vitae", listed in TOC, page numbers in sequence |

---

## Getting Started

**Prerequisites:** Node.js ≥ 18, npm ≥ 9

```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

```bash
# Build for production
npm run build

# Preview the production build locally
npm run preview
```

---

## Project Structure

```
src/
├── components/
│   ├── CoverPage.tsx              # Landing page shown on first load
│   ├── TopBar.tsx                 # Header: score chip, upload, export
│   ├── UploadArea.tsx             # Drag-and-drop / file picker + analyze button
│   ├── ChecklistPanel.tsx         # Collapsible section list with pass/fail/warn badges
│   ├── IssueDetailPanel.tsx       # Bottom drawer: rule text, explanation, fix suggestion
│   ├── PDFViewer.tsx              # pdfjs canvas renderer + highlight overlay
│   └── DocumentOptionsDialog.tsx  # Pre-analysis cover/copyright page dialog
├── engine/
│   ├── pdfParser.ts               # Extracts text items, font info, and page geometry
│   ├── rulesEngine.ts             # Orchestrates all rule modules → AnalysisResult
│   └── rules/
│       ├── coverPage.ts
│       ├── pageNumbers.ts
│       ├── margins.ts
│       ├── documentOrder.ts
│       ├── tableOfContents.ts
│       ├── tablesAndFigures.ts
│       ├── textRules.ts
│       ├── fontRules.ts
│       └── curriculumVitae.ts
├── utils/
│   ├── reportExporter.ts          # Print-to-PDF report generator
│   └── mockData.ts                # Demo results shown before a file is uploaded
└── types.ts                       # Shared TypeScript interfaces
```

---

## How It Works

### 1. PDF Parsing

`pdfParser.ts` uses **pdfjs-dist** to load the PDF in the browser. For each page it calls `getTextContent()` to extract every text run with its position (`x`, `y` in PDF user units), dimensions, font name, and font size derived from the transform matrix.

### 2. Rules Engine

Each rule module exports `checkXxx(doc, options): CheckResult[]`. The engine runs all modules in sequence and collects results. Every `CheckResult` carries:

```
id, section, ruleName,
status,       // 'passed' | 'failed' | 'warning' | 'manual'
explanation,  // plain-language finding
confidence,   // 0–1 heuristic reliability estimate
pages,        // 1-indexed page numbers involved
highlights,   // normalized bounding boxes for the overlay
ruleText,     // verbatim UNLV checklist text
suggestion    // practical fix advice
```

Rules use heuristics because PDF text extraction cannot guarantee perfect layout fidelity. Uncertain checks are flagged as `warning` or `manual` rather than falsely passed.

### 3. Score Calculation

Only verifiable checks count (manual-review items are excluded):

```
score = round((passed + 0.5 × warnings) / (passed + warnings + failed) × 100)
```

### 4. Highlight Overlay

Pages render onto a `<canvas>`. A transparent `<div>` sits on top with child elements positioned using normalized coordinates (0–1) converted from PDF user units. The PDF coordinate origin (bottom-left) is flipped to the canvas origin (top-left):

```
normalizedY = (pageHeight − pdfY − itemHeight) / pageHeight
```

---

## Adding a New Rule

1. Create `src/engine/rules/myRule.ts`:

```typescript
import type { CheckResult, DocumentData, DocumentOptions } from '../../types';

export function checkMyRule(doc: DocumentData, _options: DocumentOptions): CheckResult[] {
  const results: CheckResult[] = [];

  // ... heuristic analysis of doc.pages[n].textItems ...

  results.push({
    id: 'my-rule-id',
    section: 'text',           // one of the defined SectionId values in types.ts
    ruleName: 'My Rule',
    status: 'passed',          // 'passed' | 'failed' | 'warning' | 'manual'
    explanation: 'What was found.',
    confidence: 0.75,
    pages: [3],                // 1-indexed
    highlights: [],
    ruleText: 'Verbatim UNLV rule text.',
    suggestion: 'How to fix it.',
  });

  return results;
}
```

2. Import and call it in `src/engine/rulesEngine.ts`.

---

## Tech Stack

| | |
|---|---|
| Framework | React 18 + TypeScript |
| Build tool | Vite 5 |
| PDF parsing | pdfjs-dist 3.11 |
| Styling | Plain CSS — no UI framework |

Zero server-side dependencies. Everything runs in the browser.

---

## Known Limitations

| Limitation | Reason |
|---|---|
| Scanned / image-only PDFs | No embedded text layer; most checks fall back to Manual Review |
| Text color verification | Not exposed by the pdfjs text extraction layer |
| Exact font family names | Subset-embedded fonts in LaTeX PDFs use internal IDs; normalized but may not show the user-visible name |
| Complex multi-column layouts | Text extraction order may not match reading order |
| Tables rendered as images | Cannot detect captions inside image-based tables |
| Margin accuracy | Bounding-box heuristics have ±0.25 in tolerance |

For best results, use a PDF exported directly from Word, Google Docs, or LaTeX with embedded text.

---

## License

MIT — free to use, modify, and distribute.

This project is not affiliated with or endorsed by the University of Nevada, Las Vegas. Always consult the [UNLV Graduate College](https://www.unlv.edu/graduatecollege) for official formatting requirements.
