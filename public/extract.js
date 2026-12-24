/* Reads text out of lesson files in the teacher's browser (no AI):
 *  - PDF: text layer with pdf.js; scanned pages are rendered and read with OCR
 *  - Photos: OCR with Tesseract (English + Arabic)
 * window.Extract = { fromFile(file, onProgress) -> Promise<string>, done() }
 */
(function () {
  'use strict';
  const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/pdf.min.mjs';
  const PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/pdf.worker.min.mjs';
  const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  let pdfjs = null, worker = null, tessLoading = null;

  async function loadPdf() {
    if (!pdfjs) { pdfjs = await import(PDFJS); pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER; }
    return pdfjs;
  }
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });
  }
  async function ocrWorker(onProgress) {
    if (worker) return worker;
    tessLoading ??= (async () => {
      if (!window.Tesseract) await loadScript(TESS);
      worker = await window.Tesseract.createWorker(['eng', 'ara'], 1, {
        logger: (m) => { if (m.status && onProgress) onProgress({ stage: 'ocr', status: m.status, p: m.progress || 0 }); },
      });
      return worker;
    })();
    return tessLoading;
  }
  async function ocr(image, onProgress) {
    const w = await ocrWorker(onProgress);
    const { data } = await w.recognize(image);
    return data.text || '';
  }

  async function fromPdf(file, onProgress) {
    const lib = await loadPdf();
    const doc = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages = Math.min(doc.numPages, 30);
    let out = '', ocrPages = 0;
    for (let i = 1; i <= pages; i++) {
      onProgress && onProgress({ stage: 'pdf', page: i, pages });
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      let text = '', lastY = null;
      for (const it of tc.items) { const y = it.transform ? it.transform[5] : null; if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) text += '\n'; else if (text && !text.endsWith(' ')) text += ' '; text += it.str; lastY = y; }
      if (text.replace(/\s/g, '').length < 40 && ocrPages < 6) {
        // scanned page: draw it and read it with OCR
        ocrPages++;
        const vp = page.getViewport({ scale: 2 });
        const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        try {
          await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
          text = await ocr(c, onProgress);
        } catch (e) { ocrPages = 99; } // OCR unavailable: keep the text layer of the other pages
      }
      out += text + '\n\f';
    }
    return out;
  }

  async function fromFile(file, onProgress) {
    if (file.type === 'application/pdf') return fromPdf(file, onProgress);
    if (/^image\//.test(file.type)) { onProgress && onProgress({ stage: 'ocr', status: 'start', p: 0 }); return ocr(file, onProgress); }
    return '';
  }
  async function done() { if (worker) { try { await worker.terminate(); } catch (e) {} worker = null; tessLoading = null; } }

  window.Extract = { fromFile, done };
})();
