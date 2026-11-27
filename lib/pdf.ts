import puppeteer from 'puppeteer-core';
import { markdownToHtml } from './markdown-html';
import { embedImagesInHtml } from './pdf-images';

export interface PdfSection {
  title: string;
  content: string;
  icon?: string;
  meta?: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const STYLES = `
  @page { size: A4; margin: 20mm 16mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0; color: #263449; font-size: 11pt; line-height: 1.75;
    font-family: "Noto Sans CJK SC", "Noto Serif CJK SC", "Microsoft YaHei", sans-serif;
  }
  .cover { page-break-after: always; padding-top: 38mm; }
  .cover .brand { color: #f97316; font-size: 10pt; font-weight: 700; letter-spacing: .2em; }
  .cover .icon { font-size: 44pt; margin-top: 22mm; }
  .cover h1 { font-size: 30pt; line-height: 1.3; margin: 8mm 0 6mm; color: #0b1220; }
  .cover .subtitle { color: #64748b; font-size: 12pt; max-width: 130mm; }
  .cover .rule { width: 32mm; height: 3px; background: #f97316; margin: 12mm 0 8mm; }
  .cover .meta { color: #94a3b8; font-size: 9pt; }
  .cover .toc { margin-top: 14mm; padding: 8mm 10mm; background: #fff8ed; border-radius: 8px; }
  .cover .toc h2 { margin: 0 0 4mm; font-size: 11pt; color: #c2410c; }
  .cover .toc ol { margin: 0; padding-left: 6mm; color: #475569; font-size: 10pt; }
  .cover .toc li { margin: 1.5mm 0; }
  .doc { page-break-before: always; }
  .doc:first-of-type { page-break-before: auto; }
  .doc-header { border-bottom: 1px solid #e2e8f0; padding-bottom: 5mm; margin-bottom: 8mm; }
  .doc-header .kicker { color: #f97316; font-size: 8pt; letter-spacing: .16em; font-weight: 700; }
  .doc-header h1 { font-size: 21pt; margin: 2mm 0 1mm; color: #0b1220; }
  .doc-header .meta { color: #94a3b8; font-size: 8.5pt; }
  h1, h2, h3, h4 { color: #0b1220; page-break-after: avoid; }
  h2 { font-size: 15pt; margin-top: 9mm; border-bottom: 1px solid #e2e8f0; padding-bottom: 2mm; }
  h3 { font-size: 12pt; margin-top: 7mm; }
  p { margin: 0 0 3.5mm; }
  a { color: #ea580c; text-decoration: none; }
  blockquote {
    margin: 4mm 0; padding: 3mm 5mm; border-left: 3px solid #f97316;
    background: #fff8ed; color: #7c4a1e; border-radius: 0 6px 6px 0;
  }
  blockquote p { margin: 0; }
  code { font-family: "DejaVu Sans Mono", monospace; font-size: 9pt; }
  :not(pre) > code { background: #fff1e4; color: #b45309; padding: 1px 3px; border-radius: 3px; }
  pre {
    background: #111a2e; color: #e2e8f0; padding: 5mm; border-radius: 6px;
    overflow: hidden; white-space: pre-wrap; word-break: break-word; font-size: 8.5pt;
    page-break-inside: avoid;
  }
  pre code { background: transparent; color: inherit; padding: 0; }
  table { width: 100%; border-collapse: collapse; margin: 5mm 0; font-size: 9.5pt; }
  th, td { border: 1px solid #e2e8f0; padding: 2mm 3mm; text-align: left; }
  th { background: #f8fafc; }
  img { max-width: 100%; page-break-inside: avoid; }
  hr { border: 0; border-top: 1px solid #e2e8f0; margin: 8mm 0; }
  .hljs-keyword, .hljs-literal, .hljs-type { color: #ffb86c; }
  .hljs-string, .hljs-attr { color: #9ae6b4; }
  .hljs-comment { color: #8fa0b8; font-style: italic; }
  .hljs-title, .hljs-name { color: #90cdf4; }
`;

export async function buildPdfHtml(input: {
  title: string;
  subtitle: string;
  meta: string;
  icon: string;
  origin: string;
  sections: PdfSection[];
  showCover: boolean;
  showToc: boolean;
}): Promise<string> {
  const toc = input.showToc
    ? `<div class="toc"><h2>本集目录</h2><ol>${input.sections
        .map((section) => `<li>${escapeHtml(section.title)}</li>`)
        .join('')}</ol></div>`
    : '';

  const cover = input.showCover
    ? `<div class="cover">
        <div class="brand">SUMMER SHINE WIKI · 晴夏知识库</div>
        <div class="icon">${escapeHtml(input.icon)}</div>
        <h1>${escapeHtml(input.title)}</h1>
        <div class="rule"></div>
        <div class="subtitle">${escapeHtml(input.subtitle)}</div>
        <div class="meta">${escapeHtml(input.meta)}</div>
        ${toc}
      </div>`
    : '';

  const sections = input.sections
    .map(
      (section) => `<section class="doc">
        <div class="doc-header">
          <div class="kicker">${section.icon ? `${escapeHtml(section.icon)} ` : ''}DOCUMENT</div>
          <h1>${escapeHtml(section.title)}</h1>
          ${section.meta ? `<div class="meta">${escapeHtml(section.meta)}</div>` : ''}
        </div>
        <div class="markdown">${markdownToHtml(section.content)}</div>
      </section>`,
    )
    .join('');

  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
    <base href="${escapeHtml(input.origin)}/">
    <title>${escapeHtml(input.title)}</title><style>${STYLES}</style></head>
    <body>${cover}${sections}</body></html>`;
  return embedImagesInHtml(html);
}

export async function renderPdf(html: string, title: string): Promise<Uint8Array> {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    // Inline data URLs must be decoded before Chromium lays out the pages.
    await page.evaluate(async () => {
      await Promise.all(
        Array.from(document.images).map((image) => image.decode().catch(() => undefined)),
      );
    });
    await page.emulateMediaType('print');
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: `<div style="font-size:8px;width:100%;padding:0 16mm;color:#94a3b8;display:flex;justify-content:space-between;font-family:sans-serif;"><span>晴夏知识库</span><span>${escapeHtml(title)}</span></div>`,
      footerTemplate: `<div style="font-size:8px;width:100%;padding:0 16mm;color:#94a3b8;display:flex;justify-content:space-between;font-family:sans-serif;"><span>Summer Shine Wiki</span><span>第 <span class="pageNumber"></span> / <span class="totalPages"></span> 页</span></div>`,
      margin: { top: '20mm', right: '16mm', bottom: '20mm', left: '16mm' },
    });
    return pdf;
  } finally {
    await browser.close();
  }
}

export function pdfResponse(pdf: Uint8Array, filename: string): Response {
  const safe = filename.replace(/[\\/\r\n\t]/g, '_').slice(0, 80) || 'document';
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="wiki.pdf"; filename*=UTF-8''${encodeURIComponent(safe + '.pdf')}`,
      'Cache-Control': 'no-store',
    },
  });
}
