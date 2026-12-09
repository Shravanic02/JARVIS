import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractedChunk {
  chunkIndex: number;
  pageNumber: number;
  text: string;
}

export async function extractDocumentChunks(
  file: File,
): Promise<{ chunks: ExtractedChunk[]; fullTextPreview: string; fileType: 'pdf' | 'txt' }> {
  const lower = file.name.toLowerCase();
  const isPdf = lower.endsWith('.pdf') || file.type === 'application/pdf';
  const fileType: 'pdf' | 'txt' = isPdf ? 'pdf' : 'txt';

  const pageSegments: Array<{ pageNumber: number; text: string }> = [];

  if (isPdf) {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const maxPages = Math.min(pdf.numPages, 60);

    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (strings) {
        pageSegments.push({ pageNumber: pageNum, text: strings });
      }
    }
  } else {
    const text = (await file.text()).replace(/\r\n/g, '\n').trim();
    if (text) {
      pageSegments.push({ pageNumber: 1, text });
    }
  }

  const chunks: ExtractedChunk[] = [];
  const chunkSize = 850;
  const overlap = 120;
  let chunkIndex = 0;

  for (const seg of pageSegments) {
    let cursor = 0;
    while (cursor < seg.text.length && chunks.length < 100) {
      const end = Math.min(seg.text.length, cursor + chunkSize);
      const slice = seg.text.slice(cursor, end).trim();
      if (slice.length > 20) {
        chunks.push({
          chunkIndex,
          pageNumber: seg.pageNumber,
          text: slice,
        });
        chunkIndex++;
      }
      if (end >= seg.text.length) break;
      cursor = end - overlap;
    }
  }

  const fullTextPreview = pageSegments
    .map((p) => `[Page ${p.pageNumber}] ${p.text}`)
    .join('\n\n')
    .slice(0, 15000);

  return { chunks, fullTextPreview, fileType };
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}
