// Reads the text of a resume file IN THE BROWSER. The file itself is never uploaded.
//   PDF  -> pdf.js (Mozilla)
//   DOCX -> mammoth.js
//   TXT  -> read directly
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export async function extractText(file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (file.size > MAX_FILE_BYTES) throw new Error('File is larger than 10 MB');
  if (ext === 'txt') return file.text();
  if (ext === 'pdf') return extractPdf(file);
  if (ext === 'docx') return extractDocx(file);
  throw new Error('UNSUPPORTED');
}

async function extractPdf(file: File) {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    pages.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '));
  }
  return pages.join('\n');
}

async function extractDocx(file: File) {
  // @ts-expect-error -- the browser build has no type definitions
  const mammoth = (await import('mammoth/mammoth.browser.js')).default;
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return result.value as string;
}

/** Tidies the text: no repeated spaces or empty lines. */
export function cleanText(text: string) {
  return text
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}
