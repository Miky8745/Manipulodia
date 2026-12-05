// Certificate as a downloadable PDF. The page is drawn on a canvas (so Czech letters work with any system font)
// and embedded as one JPEG in a minimal single-page A4 PDF, which needs no PDF library.
import type { CertificateReview, SectionResult } from './ai/review';

const W = 1240; // A4 at 150 dpi
const H = 1754;
const INK = '#14182b';
const ACCENT = '#0a8f94';

function wrap (ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[]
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

function drawCertificate (name: string, gender: 'm' | 'f', school: string, sections: SectionResult[], review: CertificateReview): HTMLCanvasElement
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

    ctx.textAlign = 'center';
    ctx.fillStyle = ACCENT;
    ctx.font = '40px "Press Start 2P", monospace';
    ctx.fillText('CERTIFIKÁT', W / 2, 190);

    ctx.fillStyle = INK;
    ctx.font = 'bold 66px Georgia, serif';
    const headline = gender === 'f' ? 'Úspěšně se bránila manipulaci' : 'Úspěšně se bránil manipulaci';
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
    let y = 570;
    for (const line of wrap(ctx, review.summary, W - 240)) { ctx.fillText(line, 120, y); y += 46; }

    y += 30;
    const got = sections.reduce((a, s) => a + s.points, 0);
    const max = sections.reduce((a, s) => a + s.max, 0);
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillStyle = ACCENT;
    ctx.fillText(`Celkem: ${got} z ${max} bodů · ${sections.length} vyřešených úloh`, 120, y);
    y += 30;

    for (const s of sections)
    {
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
        for (const line of wrap(ctx, review.sections[s.id] ?? '', W - 240)) { ctx.fillText(line, 120, y); y += 38; }
        y += 6;
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#7a7f96';
    ctx.font = '24px Georgia, serif';
    ctx.fillText(`Vystaveno ${new Date().toLocaleDateString('cs-CZ')} · hodnocení vytvořila umělá inteligence`, W / 2, H - 100);
    return canvas;
}

function pdfFromJpeg (jpeg: Uint8Array, width: number, height: number): Blob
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
    const object = (n: number, body: Uint8Array | string, head = '') => {
        offsets[n] = length;
        push(`${n} 0 obj\n${head}`);
        push(body);
        push('\nendobj\n');
    };

    push('%PDF-1.4\n');
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    object(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');

    offsets[4] = length;
    push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
    push(jpeg);
    push('\nendstream\nendobj\n');

    const content = 'q 595 0 0 842 0 0 cm /Im0 Do Q';
    object(5, `${content}\nendstream`, `<< /Length ${content.length} >>\nstream\n`);

    const xref = length;
    push(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map(n => `${String(offsets[n]).padStart(10, '0')} 00000 n \n`).join('')}`);
    push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}

export async function downloadCertificate (name: string, gender: 'm' | 'f', school: string, sections: SectionResult[], review: CertificateReview)
{
    await Promise.all(['40px "Press Start 2P"'].map(f => document.fonts.load(f).catch(() => undefined)));
    const canvas = drawCertificate(name, gender, school, sections, review);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
    const jpeg = Uint8Array.from(binary, c => c.charCodeAt(0));

    const url = URL.createObjectURL(pdfFromJpeg(jpeg, W, H));
    const a = document.createElement('a');
    a.href = url;
    a.download = `certifikat-${name.replace(/[^\p{L}\p{N}]+/gu, '-')}.pdf`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
