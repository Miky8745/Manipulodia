// Worksheet ("pracovní list") for the class. The two versions (lighter 10-12, harder 13-15) are written once and
// stored as data (src/data/worksheets.json, served by the server at /api/worksheets/:level, with the same file bundled
// as a fallback). Every question is followed by blank lines for the answers. It is downloaded as a PDF.
import { apiFetch } from './apiFetch';
import stored from '../data/worksheets.json';
import { H, W, jpegOf, pdfFromJpegs, saveBlob, wrap } from './certificate';

export interface Worksheet
{
    title: string;
    intro: string;
    // blank answer lines under every question (the harder version leaves more room)
    answerLines: number;
    sections: { heading: string; scenario: string; questions: string[] }[];
    reflection: string[];
    // glossary of the key terms (manipulation, blackmail, phishing, ...), printed on the last page
    glossary: { term: string; definition: string }[];
}

// The worksheet exists in exactly two versions.
export type WorksheetLevel = 'lehci' | 'tezsi';
export const WORKSHEET_LEVELS: { id: WorksheetLevel; label: string; hint: string }[] = [
    { id: 'lehci', label: 'Lehčí verze', hint: 'jednodušší otázky, víc nápovědy' },
    { id: 'tezsi', label: 'Těžší verze', hint: 'náročnější otázky, vlastní úvaha' }
];

// The class category decides the version: 10-12 gets the lighter one, 13-15 the harder one.
export const levelForCategory = (kategorie: string): WorksheetLevel => (kategorie === '10-12' ? 'lehci' : 'tezsi');

// The stored worksheet of this version: from the server's data store, or the bundled copy when the server is not reachable.
export async function loadWorksheet (level: WorksheetLevel): Promise<Worksheet>
{
    try
    {
        const res = await apiFetch(`/api/worksheets/${level}`);
        if (res.ok)
        {
            const data = await res.json() as Worksheet;
            if (Array.isArray(data?.sections) && data.sections.length) return data;
        }
    }
    catch { /* server unreachable: use the bundled copy */ }
    return stored[level] as Worksheet;
}

async function toPdf (w: Worksheet, school: string): Promise<Blob>
{
    const pages: HTMLCanvasElement[] = [];
    const MARGIN = 110;
    const MAXW = W - 2 * MARGIN;
    let canvas: HTMLCanvasElement;
    let ctx: CanvasRenderingContext2D;
    let y = 0;

    const newPage = () => {
        canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, W, H);
        ctx.textBaseline = 'alphabetic';
        pages.push(canvas);
        y = MARGIN + 20;
    };
    const room = (needed: number) => { if (y + needed > H - MARGIN) newPage(); };
    const text = (t: string, font: string, color: string, lineH: number, indent = 0) => {
        ctx.font = font;
        ctx.fillStyle = color;
        for (const l of wrap(ctx, t, MAXW - indent)) { room(lineH); ctx.fillText(l, MARGIN + indent, y); y += lineH; }
    };
    const answerLines = (n: number) => {
        for (let i = 0; i < n; i++) { room(54); ctx.strokeStyle = '#999'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(MARGIN + 40, y + 12); ctx.lineTo(W - MARGIN, y + 12); ctx.stroke(); y += 54; }
    };

    newPage();
    text(w.title, 'bold 52px Georgia, serif', '#0a8f94', 66);
    y += 6;
    text(`Jméno: ______________________   Třída: ________${school ? `   Škola: ${school}` : ''}`, '28px Georgia, serif', '#14182b', 44);
    y += 6;
    if (w.intro) { text(w.intro, 'italic 30px Georgia, serif', '#2b3047', 42); y += 10; }

    w.sections.forEach((s, i) => {
        room(200);
        y += 24;
        text(`${i + 1}. ${s.heading}`, 'bold 38px Georgia, serif', '#14182b', 52);
        text(s.scenario, '30px Georgia, serif', '#2b3047', 42);
        y += 8;
        s.questions.forEach((q, k) => { room(160); text(`${k + 1}. ${q}`, '30px Georgia, serif', '#14182b', 42, 0); answerLines(w.answerLines); });
    });
    if (w.reflection.length)
    {
        room(240);
        y += 24;
        text('Zamyšlení', 'bold 38px Georgia, serif', '#14182b', 52);
        w.reflection.forEach((q, k) => { room(160); text(`${k + 1}. ${q}`, '30px Georgia, serif', '#14182b', 42); answerLines(w.answerLines); });
    }

    // Last page: glossary of the key terms.
    newPage();
    text('Slovníček klíčových pojmů', 'bold 44px Georgia, serif', '#0a8f94', 60);
    y += 10;
    w.glossary.forEach(g => {
        room(120);
        text(g.term, 'bold 30px Georgia, serif', '#14182b', 42);
        text(g.definition, '28px Georgia, serif', '#2b3047', 38, 30);
        y += 12;
    });

    return pdfFromJpegs(pages.map(jpegOf), W, H);
}

// The worksheet is only offered as a PDF.
export async function downloadWorksheet (w: Worksheet, school: string, level: WorksheetLevel)
{
    await document.fonts.ready;
    saveBlob(await toPdf(w, school), `pracovni-list-${level === 'lehci' ? 'lehci' : 'tezsi'}.pdf`);
}
