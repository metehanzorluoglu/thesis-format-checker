/**
 * pdfParser.ts
 * Loads a PDF file with pdfjs-dist and extracts per-page text items
 * (with position, font name, and approximate font size).
 */

import * as pdfjsLib from 'pdfjs-dist';
import type { DocumentData, PageData, TextItemData } from '../types';

// ── Worker setup ─────────────────────────────────────────────────────────────
// Use the versioned CDN so the worker is always in sync with the library.
pdfjsLib.GlobalWorkerOptions.workerSrc =
  `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.js`;

// ── Main entry point ─────────────────────────────────────────────────────────

export async function parsePDF(
  file: File,
  onProgress?: (fraction: number) => void
): Promise<DocumentData> {
  const arrayBuffer = await file.arrayBuffer();

  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const totalPages = pdf.numPages;
  const pages: PageData[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1.0 });

    // Extract text items
    const textContent = await page.getTextContent();

    const textItems: TextItemData[] = [];
    for (const item of textContent.items) {
      // TextMarkedContent items don't have 'str'
      if (!('str' in item)) continue;
      const raw = item.str;
      if (!raw) continue;

      // transform = [a, b, c, d, tx, ty]
      // tx/ty are the position in PDF user units (origin: bottom-left)
      const [a, b, , , tx, ty] = item.transform as number[];
      const fontSize = Math.sqrt(a * a + b * b); // scale magnitude

      textItems.push({
        text: raw,
        x: tx,
        y: ty,
        width: item.width ?? 0,
        height: item.height ?? fontSize,
        fontSize: Math.abs(fontSize) || 12,
        fontName: (item as { fontName?: string }).fontName ?? 'unknown',
        pageIndex: pageNum - 1,
      });
    }

    pages.push({
      pageIndex: pageNum - 1,
      width: viewport.width,
      height: viewport.height,
      textItems,
    });

    onProgress?.((pageNum) / totalPages);
  }

  return { pages, totalPages, fileName: file.name };
}

/** Render a single PDF page onto a <canvas> element.
 *  Returns the canvas so callers can also draw highlights on top. */
export async function renderPage(
  file: File,
  pageIndex: number,   // 0-indexed
  canvas: HTMLCanvasElement,
  scale: number
): Promise<void> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const page = await pdf.getPage(pageIndex + 1);
  const viewport = page.getViewport({ scale });

  canvas.width = viewport.width;
  canvas.height = viewport.height;

  const ctx = canvas.getContext('2d')!;
  await page.render({ canvasContext: ctx, viewport }).promise;
}
