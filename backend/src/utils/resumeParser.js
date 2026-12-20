const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const { createWorker } = require('tesseract.js');

const execFileAsync = promisify(execFile);

const MAX_OCR_PAGES = Number(process.env.OCR_MAX_PAGES || 3);
const OCR_TIMEOUT_MS = Number(process.env.OCR_TIMEOUT_MS || 120000);
const TESS_CACHE = process.env.TESSERACT_CACHE || path.join(__dirname, '..', '..', '.tessdata');

// Tesseract OCR on one or more images. Errors are routed into a promise so they never crash the server.
async function ocrImages(imagePaths) {
  fs.mkdirSync(TESS_CACHE, { recursive: true });

  let rejectOnError;
  const workerFailed = new Promise((_, reject) => { rejectOnError = reject; });
  workerFailed.catch(() => {});

  let worker;
  try {
    const run = (async () => {
      worker = await createWorker('eng', 1, {
        cachePath: TESS_CACHE,
        errorHandler: (err) => rejectOnError(err instanceof Error ? err : new Error(String(err))),
      });
      let text = '';
      for (const img of imagePaths) {
        const { data } = await worker.recognize(img);
        text += `${data.text}\n`;
      }
      return text.trim();
    })();
    run.catch(() => {});
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('OCR timed out')), OCR_TIMEOUT_MS).unref());
    return await Promise.race([run, workerFailed, timeout]);
  } finally {
    if (worker) await worker.terminate().catch(() => {});
  }
}

// Scanned PDF: convert pages to PNG with pdftoppm (poppler-utils), then OCR them.
async function ocrPdf(pdfPath) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jobportal-ocr-'));
  try {
    await execFileAsync('pdftoppm', ['-r', '200', '-png', '-l', String(MAX_OCR_PAGES), pdfPath, path.join(tmpDir, 'page')]);
    const pages = fs.readdirSync(tmpDir).filter((f) => f.endsWith('.png')).sort().map((f) => path.join(tmpDir, f));
    if (pages.length === 0) return '';
    return await ocrImages(pages);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

// OCR must never break an upload: on failure the resume is saved as "scanned" without text.
async function safeOcr(fn, input) {
  try {
    const text = await fn(input);
    return text && text.length >= 20 ? text : null;
  } catch (err) {
    console.error('[ocr] Tesseract OCR failed:', err.message);
    return null;
  }
}

async function parseResume(absoluteFilePath, originalName) {
  const ext = path.extname(originalName).toLowerCase();

  if (ext === '.pdf') {
    const buffer = fs.readFileSync(absoluteFilePath);
    const result = await pdfParse(buffer).catch(() => ({ text: '' }));
    const text = (result.text || '').trim();
    if (text.length < 40) {
      return { file_format: 'scanned', parsed_text: await safeOcr(ocrPdf, absoluteFilePath) };
    }
    return { file_format: 'pdf', parsed_text: text };
  }

  if (ext === '.docx') {
    const result = await mammoth.extractRawText({ path: absoluteFilePath }).catch(() => ({ value: '' }));
    return { file_format: 'docx', parsed_text: (result.value || '').trim() };
  }

  if (['.png', '.jpg', '.jpeg'].includes(ext)) {
    return { file_format: 'scanned', parsed_text: await safeOcr((p) => ocrImages([p]), absoluteFilePath) };
  }

  return { file_format: 'scanned', parsed_text: null };
}

module.exports = { parseResume };