// Worksheet ("pracovní list") for the class: the AI writes it for the teacher's age group, and it can be saved
// in several formats (PDF, Word, HTML, text, Markdown).
import { requestReply, type ChatMessage } from '../ai/chatApi';
import { H, W, jpegOf, pdfFromJpegs, saveBlob, wrap } from './certificate';

export interface Worksheet
{
    title: string;
    intro: string;
    sections: { heading: string; scenario: string; questions: string[]; answerKey: string }[];
    reflection: string[];
}

// The worksheet exists in exactly two versions.
export type WorksheetLevel = 'lehci' | 'tezsi';
export const WORKSHEET_LEVELS: { id: WorksheetLevel; label: string; hint: string }[] = [
    { id: 'lehci', label: 'Lehčí verze', hint: 'jednodušší otázky, víc nápovědy' },
    { id: 'tezsi', label: 'Těžší verze', hint: 'náročnější otázky, vlastní úvaha' }
];

// The class category decides the version: 10-12 gets the lighter one, 13-15 the harder one.
export const levelForCategory = (kategorie: string): WorksheetLevel => (kategorie === '10-12' ? 'lehci' : 'tezsi');

const LEVEL_PROMPT: Record<WorksheetLevel, string> = {
    lehci: 'LEHČÍ verze: krátké a jednoduché otázky, často s možnostmi nebo s nápovědou (např. "Co je správné: a) ... b) ..."), '
        + 'žáci odpovídají jednou až dvěma větami, konkrétní situace a jednoduchá slova.',
    tezsi: 'TĚŽŠÍ verze: náročnější otevřené otázky na vlastní úvahu, hledání příčin a důsledků, srovnání situací, '
        + 'navržení vlastního řešení a argumentaci. Žáci odpovídají několika větami.'
};

export type WorksheetFormat = 'pdf' | 'docx' | 'html' | 'txt' | 'md';
export const WORKSHEET_FORMATS: { id: WorksheetFormat; label: string }[] = [
    { id: 'pdf', label: 'PDF (.pdf)' },
    { id: 'docx', label: 'Word (.doc)' },
    { id: 'html', label: 'Webová stránka (.html)' },
    { id: 'md', label: 'Markdown (.md)' },
    { id: 'txt', label: 'Prostý text (.txt)' }
];

const TOPICS = [
    'Cizí muž v parku, který chce dítě odvést (kamarádí se, láká na sladkosti a zvířátka, tlačí na něj)',
    'Dva starší kluci ve třídě, kteří se snaží nové dítě vydírat a zmanipulovat (šikana, vydírání, jak se bránit a komu to říct)',
    'Falešný profil na Snapchatu (zpětné vyhledávání fotek, poloha, stáří účtu, chování v chatu) a jak poznat, kdo za ním je',
    'Podvodný odkaz v SMS s falešnou výhrou (phishing, napadení zařízení) a jak se mu vyhnout'
];

export async function generateWorksheet (kategorie: string, level: WorksheetLevel): Promise<Worksheet>
{
    const messages: ChatMessage[] = [
        {
            role: 'system',
            content: 'Jsi zkušený učitel prevence rizikového chování na internetu. Píšeš česky pracovní list k výchovné hře Manipulodia '
                + `pro žáky ve věku ${kategorie} let (přizpůsob slovník a délku vět tomuto věku). `
                + `Existují dvě verze listu, teď píšeš tuto: ${LEVEL_PROMPT[level]} `
                + 'Pracovní list se vytiskne a žáci ho vyplňují po odehrání hry. Témata hry (každé je jedna sekce): '
                + TOPICS.map((t, i) => `${i + 1}. ${t}`).join(' ')
                + ' Každá sekce má krátký popis situace (2 až 3 věty), 3 až 4 otázky k zamyšlení nebo úkoly a stručný klíč správných odpovědí pro učitele. '
                + 'Na konec přidej 2 až 3 obecné otázky k zamyšlení. Piš oslovení bez konkrétního pohlaví (např. "co bys udělal/a"). '
                + 'Odpověz POUZE platným JSON bez markdownu a dalšího textu v tomto tvaru: '
                + '{"title": "...", "intro": "1 až 2 věty úvodu", "sections": [{"heading": "...", "scenario": "...", "questions": ["..."], "answerKey": "..."}], "reflection": ["..."]}.'
        },
        { role: 'user', content: `Vytvoř ${level === 'lehci' ? 'lehčí' : 'těžší'} pracovní list pro věkovou skupinu ${kategorie} let.` }
    ];

    const raw = await Promise.race([
        requestReply(messages),
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('timeout')), 90000))
    ]);
    const parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) as Partial<Worksheet>;
    const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
    const list = (v: unknown) => (Array.isArray(v) ? v.map(text).filter(Boolean) : []);

    const sections = (Array.isArray(parsed.sections) ? parsed.sections : []).map(s => ({
        heading: text(s?.heading),
        scenario: text(s?.scenario),
        questions: list(s?.questions),
        answerKey: text(s?.answerKey)
    })).filter(s => s.heading && s.questions.length);
    if (sections.length === 0) throw new Error('empty worksheet');

    return {
        title: text(parsed.title) || `Pracovní list Manipulodia (${level === 'lehci' ? 'lehčí' : 'těžší'} verze)`,
        intro: text(parsed.intro),
        sections,
        reflection: list(parsed.reflection)
    };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function toText (w: Worksheet, school: string, markdown: boolean): string
{
    const h1 = (t: string) => (markdown ? `# ${t}` : `${t.toUpperCase()}\n${'='.repeat(t.length)}`);
    const h2 = (t: string) => (markdown ? `## ${t}` : `${t}\n${'-'.repeat(t.length)}`);
    const out = [h1(w.title), `Jméno: ______________________   Třída: ________   ${school ? `Škola: ${school}` : ''}`.trim(), w.intro];
    w.sections.forEach((s, i) => {
        out.push(h2(`${i + 1}. ${s.heading}`), s.scenario);
        s.questions.forEach((q, k) => out.push(`${k + 1}. ${q}\n   ________________________________________________`));
    });
    if (w.reflection.length) out.push(h2('Zamyšlení'), ...w.reflection.map((q, k) => `${k + 1}. ${q}\n   ________________________________________________`));
    out.push(h2('Klíč pro učitele'), ...w.sections.map((s, i) => `${i + 1}. ${s.heading}: ${s.answerKey}`));
    return out.filter(Boolean).join('\n\n') + '\n';
}

function toHtml (w: Worksheet, school: string): string
{
    const line = '<div style="border-bottom:1px solid #444;height:26px;margin:2px 0"></div>'.repeat(2);
    const sections = w.sections.map((s, i) => `
<h2>${i + 1}. ${esc(s.heading)}</h2>
<p>${esc(s.scenario)}</p>
<ol>${s.questions.map(q => `<li>${esc(q)}${line}</li>`).join('')}</ol>`).join('');
    const reflection = w.reflection.length ? `<h2>Zamyšlení</h2><ol>${w.reflection.map(q => `<li>${esc(q)}${line}</li>`).join('')}</ol>` : '';
    const key = `<h2 style="page-break-before:always">Klíč pro učitele</h2><ol>${w.sections.map(s => `<li><b>${esc(s.heading)}:</b> ${esc(s.answerKey)}</li>`).join('')}</ol>`;
    return `<!DOCTYPE html>
<html lang="cs" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>${esc(w.title)}</title>
<style>body{font-family:Georgia,serif;max-width:760px;margin:24px auto;line-height:1.45;color:#14182b}h1{color:#0a8f94}h2{margin-top:28px}li{margin-bottom:10px}</style></head>
<body><h1>${esc(w.title)}</h1>
<p>Jméno: ______________________ &nbsp; Třída: ________ ${school ? `&nbsp; Škola: ${esc(school)}` : ''}</p>
<p><i>${esc(w.intro)}</i></p>${sections}${reflection}${key}</body></html>`;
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
        s.questions.forEach((q, k) => { room(160); text(`${k + 1}. ${q}`, '30px Georgia, serif', '#14182b', 42, 0); answerLines(2); });
    });
    if (w.reflection.length)
    {
        room(240);
        y += 24;
        text('Zamyšlení', 'bold 38px Georgia, serif', '#14182b', 52);
        w.reflection.forEach((q, k) => { room(160); text(`${k + 1}. ${q}`, '30px Georgia, serif', '#14182b', 42); answerLines(3); });
    }

    newPage();
    text('Klíč pro učitele', 'bold 44px Georgia, serif', '#0a8f94', 60);
    y += 10;
    w.sections.forEach((s, i) => { room(120); text(`${i + 1}. ${s.heading}`, 'bold 30px Georgia, serif', '#14182b', 42); text(s.answerKey, '28px Georgia, serif', '#2b3047', 38, 30); y += 12; });

    return pdfFromJpegs(pages.map(jpegOf), W, H);
}

export async function downloadWorksheet (w: Worksheet, school: string, level: WorksheetLevel, format: WorksheetFormat)
{
    const base = `pracovni-list-${level === 'lehci' ? 'lehci' : 'tezsi'}`;
    switch (format)
    {
        case 'pdf':
            await document.fonts.ready;
            saveBlob(await toPdf(w, school), `${base}.pdf`);
            break;
        case 'docx':
            saveBlob(new Blob(['\ufeff', toHtml(w, school)], { type: 'application/msword' }), `${base}.doc`);
            break;
        case 'html':
            saveBlob(new Blob([toHtml(w, school)], { type: 'text/html;charset=utf-8' }), `${base}.html`);
            break;
        case 'md':
            saveBlob(new Blob([toText(w, school, true)], { type: 'text/markdown;charset=utf-8' }), `${base}.md`);
            break;
        default:
            saveBlob(new Blob([toText(w, school, false)], { type: 'text/plain;charset=utf-8' }), `${base}.txt`);
    }
}
