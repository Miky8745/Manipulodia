// Certificate as a downloadable PDF. The page is drawn on a canvas (so Czech letters work with any system font)
// and embedded as JPEGs (one per page) in a minimal A4 PDF, which needs no PDF library.
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-ext-400.css';
import '@fontsource/dm-sans/latin-700.css';
import '@fontsource/dm-sans/latin-ext-700.css';
import type { CertificateReview, SectionResult } from '../ai/review';
import diplomaTemplateUrl from '../sprites/story/cert/diplom-sablona.jpg';

export const W = 1240; // A4 at 150 dpi
export const H = 1754;
const INK = '#14182b';
const ACCENT = '#0a8f94';

export function wrap (ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[]
{
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(/\s+/))
    {
        const test = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(test).width > maxWidth) { lines.push(line); line = word; }
        else line = test;
    }
    if (line) lines.push(line);
    return lines;
}

// Share of the possible points a player needs (more than) to get the certificate.
export const CERT_THRESHOLD = 0.55;

// "shrnuti" = the AI summary of a student's game; "certifikat" = the diploma for students who defended successfully.
export type DocumentKind = 'shrnuti' | 'certifikat';

// The text is laid out in flow: when the next block no longer fits on the page, it continues on a new page
// (a task block is never split in half). Every page gets the frame, a page number and the footer.
const PAGE_BOTTOM = H - 150; // the lowest y a block of text may reach
const KIND_LABEL: Record<DocumentKind, string> = { certifikat: 'Certifikát', shrnuti: 'Shrnutí' };

function newPage (): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }
{
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fffdf6';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 10;
    ctx.strokeRect(40, 40, W - 80, H - 80);
    ctx.lineWidth = 3;
    ctx.strokeRect(64, 64, W - 128, H - 128);
    return { canvas, ctx };
}

function drawCertificate (name: string, gender: 'm' | 'f', kind: DocumentKind, school: string, sections: SectionResult[], review: CertificateReview): HTMLCanvasElement[]
{
    const pages: HTMLCanvasElement[] = [];
    let { canvas, ctx } = newPage();
    pages.push(canvas);
    let y = 0;

    // Continues on a fresh page with a small heading, so the reader knows whose document it is.
    const nextPage = () =>
    {
        ({ canvas, ctx } = newPage());
        pages.push(canvas);
        ctx.textAlign = 'center';
        ctx.fillStyle = ACCENT;
        ctx.font = 'bold 34px Georgia, serif';
        ctx.fillText(`${KIND_LABEL[kind]} · ${name} (pokračování)`, W / 2, 160);
        ctx.textAlign = 'left';
        y = 220;
    };

    ctx.textAlign = 'center';
    ctx.fillStyle = ACCENT;
    ctx.font = '40px "Press Start 2P", monospace';
    ctx.fillText(kind === 'certifikat' ? 'CERTIFIKÁT' : 'SHRNUTÍ', W / 2, 190);

    ctx.fillStyle = INK;
    ctx.font = 'bold 66px Georgia, serif';
    // The past tense follows the gender the player chose.
    const headline = kind === 'certifikat' ? (gender === 'f' ? 'Úspěšně se bránila manipulaci' : 'Úspěšně se bránil manipulaci') : 'Shrnutí hry';
    ctx.fillText(headline, W / 2, 310);

    ctx.font = 'bold 80px Georgia, serif';
    ctx.fillStyle = ACCENT;
    ctx.fillText(name, W / 2, 430);

    ctx.fillStyle = '#555a70';
    ctx.font = '30px Georgia, serif';
    ctx.fillText(`Manipulodia${school ? ` · ${school}` : ''}`, W / 2, 485);

    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = '33px Georgia, serif';
    y = 570;
    for (const line of wrap(ctx, review.summary, W - 240))
    {
        if (y > PAGE_BOTTOM) { nextPage(); ctx.fillStyle = INK; ctx.font = '33px Georgia, serif'; }
        ctx.fillText(line, 120, y);
        y += 46;
    }

    y += 30;
    const got = sections.reduce((a, s) => a + s.points, 0);
    const max = sections.reduce((a, s) => a + s.max, 0);
    if (y > PAGE_BOTTOM) nextPage();
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillStyle = ACCENT;
    ctx.fillText(`Celkem: ${got} z ${max} bodů · ${sections.length} vyřešených úloh`, 120, y);
    y += 30;

    for (const s of sections)
    {
        ctx.font = '28px Georgia, serif';
        const lines = wrap(ctx, review.sections[s.id] ?? '', W - 240);
        // The whole block (title + text) has to fit; otherwise it starts on the next page.
        if (y + 40 + 52 + lines.length * 38 + 6 > PAGE_BOTTOM) nextPage();

        y += 40;
        ctx.strokeStyle = '#d5d8e6';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(120, y - 28); ctx.lineTo(W - 120, y - 28); ctx.stroke();

        ctx.fillStyle = INK;
        ctx.font = 'bold 32px Georgia, serif';
        ctx.fillText(s.title, 120, y + 10);
        ctx.textAlign = 'right';
        ctx.fillStyle = ACCENT;
        ctx.fillText(`${s.points} z ${s.max} b.`, W - 120, y + 10);
        ctx.textAlign = 'left';

        ctx.fillStyle = '#2b3047';
        ctx.font = '28px Georgia, serif';
        y += 52;
        for (const line of lines) { ctx.fillText(line, 120, y); y += 38; }
        y += 6;
    }

    // Footer (and "Strana x / y" when there is more than one page) on every page.
    const date = new Date().toLocaleDateString('cs-CZ');
    pages.forEach((page, i) => {
        const c = page.getContext('2d')!;
        c.textAlign = 'center';
        c.fillStyle = '#7a7f96';
        c.font = '24px Georgia, serif';
        c.fillText(`Vystaveno ${date} · hodnocení vytvořila umělá inteligence`, W / 2, H - 100);
        if (pages.length > 1) c.fillText(`Strana ${i + 1} z ${pages.length}`, W / 2, H - 130);
    });
    return pages;
}

export function pdfFromJpegs (jpegs: Uint8Array[], width: number, height: number, pageW = 595, pageH = 842): Blob
{
    const enc = new TextEncoder();
    const parts: Uint8Array[] = [];
    const offsets: number[] = [];
    let length = 0;
    const push = (data: Uint8Array | string) => {
        const bytes = typeof data === 'string' ? enc.encode(data) : data;
        parts.push(bytes);
        length += bytes.length;
    };

    // Objects: 1 catalog, 2 page tree, then per page three objects (page, image, content stream).
    const pageObj = (i: number) => 3 + i * 3;
    push('%PDF-1.4\n');
    offsets[1] = length;
    push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    offsets[2] = length;
    push(`2 0 obj\n<< /Type /Pages /Kids [${jpegs.map((_, i) => `${pageObj(i)} 0 R`).join(' ')}] /Count ${jpegs.length} >>\nendobj\n`);

    jpegs.forEach((jpeg, i) => {
        const page = pageObj(i), image = page + 1, content = page + 2;
        offsets[page] = length;
        push(`${page} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 ${image} 0 R >> >> /Contents ${content} 0 R >>\nendobj\n`);
        offsets[image] = length;
        push(`${image} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
        push(jpeg);
        push('\nendstream\nendobj\n');
        const draw = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im0 Do Q`;
        offsets[content] = length;
        push(`${content} 0 obj\n<< /Length ${draw.length} >>\nstream\n${draw}\nendstream\nendobj\n`);
    });

    const count = 3 + jpegs.length * 3;
    const xref = length;
    let table = `xref\n0 ${count}\n0000000000 65535 f \n`;
    for (let n = 1; n < count; n++) table += `${String(offsets[n]).padStart(10, '0')} 00000 n \n`;
    push(table);
    push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}

export interface CertificateInput
{
    name: string;
    gender: 'm' | 'f';
    kind: DocumentKind;
    sections: SectionResult[];
    review: CertificateReview;
}

export function jpegOf (canvas: HTMLCanvasElement): Uint8Array
{
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
    return Uint8Array.from(binary, c => c.charCodeAt(0));
}

export function saveBlob (blob: Blob, filename: string)
{
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// One PDF with the pages of every student (a long summary continues on further pages).
export async function downloadCertificates (school: string, items: CertificateInput[], filename: string)
{
    await document.fonts.load('40px "Press Start 2P"').catch(() => undefined);
    const pages = items.flatMap(i => drawCertificate(i.name, i.gender, i.kind, school, i.sections, i.review)).map(jpegOf);
    saveBlob(pdfFromJpegs(pages, W, H), filename);
}

// The diploma: the designed template (landscape A4, from the Canva PDF in src/sprites/story/cert) with the student's name
// written in the blank space and today's date instead of the date that was baked into the template.
const DIPLOMA_PT_W = 842.25; // template size in PDF points
const DIPLOMA_PT_H = 595.5;
const DIPLOMA_INK = '#2b0d28';

function loadImage (url: string): Promise<HTMLImageElement>
{
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = url;
    });
}

function drawDiploma (template: HTMLImageElement, name: string, date: string): HTMLCanvasElement
{
    const canvas = document.createElement('canvas');
    canvas.width = template.naturalWidth;
    canvas.height = template.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    const k = canvas.width / DIPLOMA_PT_W; // pixels per PDF point
    ctx.drawImage(template, 0, 0);

    // Cover the date that is part of the template, then write the current one in its place.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(300 * k, 378 * k, 245 * k, 24 * k);
    ctx.textAlign = 'center';
    ctx.fillStyle = DIPLOMA_INK;
    ctx.font = `400 ${17 * k}px "DM Sans", sans-serif`;
    ctx.fillText(`vystaveno dne ${date}`, (DIPLOMA_PT_W / 2) * k, 397 * k);

    // The name: as large as fits between the heading and the line.
    let size = 64;
    ctx.font = `700 ${size * k}px "DM Sans", sans-serif`;
    while (size > 24 && ctx.measureText(name).width > 620 * k) { size -= 2; ctx.font = `700 ${size * k}px "DM Sans", sans-serif`; }
    ctx.fillText(name, (DIPLOMA_PT_W / 2) * k, 275 * k);
    return canvas;
}

// One PDF, one diploma page per name.
export async function downloadDiplomas (names: string[], filename: string)
{
    await Promise.all(['400 17px "DM Sans"', '700 64px "DM Sans"'].map(f => document.fonts.load(f, 'ČŘŠŽáéíóúůýě').catch(() => undefined)));
    const template = await loadImage(diplomaTemplateUrl);
    const d = new Date();
    const date = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}. ${d.getFullYear()}`;
    const pages = names.map(n => jpegOf(drawDiploma(template, n, date)));
    saveBlob(pdfFromJpegs(pages, template.naturalWidth, template.naturalHeight, DIPLOMA_PT_W, DIPLOMA_PT_H), filename);
}

export const certificateFilename = (name: string, kind: DocumentKind) => `${kind === 'certifikat' ? 'certifikat' : 'shrnuti'}-${name.replace(/[^\p{L}\p{N}]+/gu, '-')}.pdf`;
