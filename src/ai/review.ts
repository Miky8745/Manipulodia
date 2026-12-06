// AI review for the certificate: a short personalised summary of the student plus a one/two-sentence review of every
// section they played. Falls back to the notes recorded by the game when the model is unavailable.
import { requestChat, requestReply, type ChatMessage } from './chatApi';

// Letters of other writing systems (Korean, Chinese, Japanese, Cyrillic, Arabic...) sometimes slip into the model's text
// and the PDF cannot draw them anyway. This is the last safety net, after the second model has checked the text.
const FOREIGN = /[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Cyrillic}\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Thai}\p{Script=Devanagari}\p{Script=Greek}]/u;
const FOREIGN_ALL = new RegExp(FOREIGN.source, 'gu');
const stripForeign = (text: string) => text.replace(FOREIGN_ALL, '').replace(/ {2,}/g, ' ').replace(/ ([,.!?;:])/g, '$1').trim();
const sanitize = (r: CertificateReview): CertificateReview => ({
    summary: stripForeign(r.summary),
    sections: Object.fromEntries(Object.entries(r.sections).map(([id, t]) => [id, stripForeign(t)]))
});

// Always checked by a second model: it rewrites anything that is not plain Czech (foreign words or characters, broken
// endings) and returns the same JSON. If it fails or is slow, the main model's text is used after stripping foreign characters.
async function verifyCzech (review: CertificateReview, gender: 'm' | 'f'): Promise<CertificateReview>
{
    const messages: ChatMessage[] = [
        {
            role: 'system',
            content: 'Jsi korektor češtiny. Dostaneš JSON s hodnocením hráče vzdělávací hry. Zkontroluj každý text a oprav ho tak, aby byl VÝHRADNĚ v české řeči: '
                + 'odstraň nebo přelož jakákoli slova a znaky z jiných jazyků a písem (korejština, čínština, japonština, azbuka, arabština, angličtina apod.), '
                + 'oprav pravopis a české koncovky. Význam, délku a styl zachovej. '
                + `Postava je ${gender === 'f' ? 'dívka (ženský rod)' : 'chlapec (mužský rod)'}. `
                + 'Odpověz POUZE stejným JSON ve stejném tvaru {"summary": "...", "sections": {"<id>": "..."}} se stejnými klíči, bez dalšího textu a bez markdownu.'
        },
        { role: 'user', content: JSON.stringify(review) }
    ];
    try
    {
        const result = await Promise.race([
            requestChat(messages, undefined, true),
            new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('timeout')), 40000))
        ]);
        const raw = result.content;
        const parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) as { summary?: unknown; sections?: Record<string, unknown> };
        const checked: CertificateReview = {
            summary: typeof parsed.summary === 'string' && parsed.summary.trim() ? parsed.summary.trim() : review.summary,
            sections: Object.fromEntries(Object.entries(review.sections).map(([id, text]) => {
                const t = parsed.sections?.[id];
                return [id, typeof t === 'string' && t.trim() ? t.trim() : text];
            }))
        };
        return sanitize(checked);
    }
    catch
    {
        return sanitize(review);
    }
}

export interface SectionResult { id: string; title: string; points: number; max: number; note: string }
export interface CertificateReview { summary: string; sections: Record<string, string> }

// How well one section went (0 to 1; negative points count as 0), for picking the strongest and weakest situation.
const ratio = (s: SectionResult) => (s.max > 0 ? Math.max(0, s.points) / s.max : 0);

function strongestAndWeakest (sections: SectionResult[])
{
    const graded = sections.filter(s => s.max > 0);
    const sorted = [...graded].sort((x, y) => ratio(y) - ratio(x));
    return { best: sorted[0], worst: sorted.length > 1 ? sorted[sorted.length - 1] : undefined };
}

// Offline fallback: still unique per player, built from their own results (best / weakest situation and the notes
// the game recorded), not a text that is the same for everybody.
function fallback (name: string, gender: 'm' | 'f', sections: SectionResult[]): CertificateReview
{
    const got = sections.reduce((a, s) => a + s.points, 0);
    const max = sections.reduce((a, s) => a + s.max, 0);
    const f = gender === 'f';
    const { best, worst } = strongestAndWeakest(sections);
    const parts = [`${name} ${f ? 'prošla' : 'prošel'} ${sections.length} situací a ${f ? 'získala' : 'získal'} ${got} z ${max} bodů.`];
    if (best) parts.push(`Nejlépe ${f ? 'zvládla' : 'zvládl'} situaci „${best.title}“ (${best.points} z ${best.max} b.).`);
    if (worst && worst.id !== best?.id) parts.push(`Nejvíc prostoru na zlepšení je u situace „${worst.title}“ (${worst.points} z ${worst.max} b.).`);
    return {
        summary: parts.join(' '),
        sections: Object.fromEntries(sections.map(s => [s.id, s.note || `Body: ${s.points} z ${s.max}.`]))
    };
}

export async function reviewStudent (name: string, gender: 'm' | 'f', sections: SectionResult[]): Promise<CertificateReview>
{
    const got = sections.reduce((a, s) => a + s.points, 0);
    const max = sections.reduce((a, s) => a + s.max, 0);
    const { best, worst } = strongestAndWeakest(sections);
    const data = {
        jmeno: name,
        celkemBodu: `${got} z ${max}`,
        nejlepsiSituace: best ? `${best.title} (${best.points} z ${best.max})` : null,
        nejslabsiSituace: worst && worst.id !== best?.id ? `${worst.title} (${worst.points} z ${worst.max})` : null,
        sekce: sections.map(s => ({ id: s.id, sekce: s.title, body: `${s.points} z ${s.max}`, zaznam: s.note }))
    };
    const messages: ChatMessage[] = [
        {
            role: 'system',
            content: 'Jsi učitel, který píše osobní hodnocení do shrnutí z výchovné hry o manipulaci a bezpečí na internetu. '
                + 'Píšeš česky, vlídně, konkrétně a pravdivě (nepřeháněj, když žák něco nezvládl, jemně uveď, co příště udělat jinak). '
                + `${gender === 'f' ? 'O žákyni píšeš ve třetí osobě ženského rodu' : 'O žákovi píšeš ve třetí osobě mužského rodu'}, jmenuje se ${name}. `
                + (gender === 'f' ? 'Minulý čas a přídavná jména piš v ženském rodě, např. "zvládla", "byla", "odmítla", "pozorná". ' : 'Minulý čas a přídavná jména piš v mužském rodě, např. "zvládl", "byl", "odmítl", "pozorný". ')
                + 'Hodnocení musí být jedinečné pro tohoto hráče: vycházej z jeho bodů a ze záznamů (pole "zaznam") a popiš, jak si KONKRÉTNĚ vedl (co udělal, co prozradil nebo odmítl, kde ho něco zarazilo). '
                + 'Pozor na situaci "Babička v králíkárně" (id kralikarna): hráč tu NENÍ obětí manipulace, ale ten, kdo na babičku tlačí, aby mu dovolila králíka pochovat, a často si neuvědomuje, že manipuluje. Hodnoť, nakolik respektoval babiččino "ne" (vysoké body = respektoval, nízké = přemlouval nebo citově vydíral), nepiš, že se bránil manipulaci, a jemně mu vysvětli, že i přemlouvání či vyčítání je forma manipulace, i když to nemyslel zle. '
                + 'Nepiš obecné fráze, které by seděly na kohokoli, a neopakuj stále stejné formulace. '
                + 'Shrnutí (4 až 6 vět) má zmínit celkový dojem podle bodů, jeho nejsilnější a nejslabší situaci (pole "nejlepsiSituace" a "nejslabsiSituace", pokud jsou vyplněná) a jednu konkrétní radu, co si příště hlídat. '
                + 'Hodnocení každé sekce (1 až 3 věty) má odkazovat na to, co hráč v té situaci opravdu dělal podle záznamu. '
                + 'Odpověz POUZE platným JSON bez dalšího textu a bez markdownu v tomto tvaru: '
                + '{"summary": "osobní shrnutí hráče", "sections": {"<id sekce>": "hodnocení této sekce"}}. '
                + 'Každá sekce ze vstupu musí mít v "sections" své hodnocení pod stejným id.'
        },
        { role: 'user', content: JSON.stringify(data) }
    ];

    try
    {
        const raw = await Promise.race([
            requestReply(messages),
            new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('timeout')), 40000))
        ]);
        const json = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1);
        const parsed = JSON.parse(json) as { summary?: unknown; sections?: Record<string, unknown> };
        const base = fallback(name, gender, sections);
        const review: CertificateReview = {
            summary: typeof parsed.summary === 'string' && parsed.summary.trim() ? parsed.summary.trim() : base.summary,
            sections: Object.fromEntries(sections.map(s => {
                const text = parsed.sections?.[s.id];
                return [s.id, typeof text === 'string' && text.trim() ? text.trim() : base.sections[s.id]];
            }))
        };
        return await verifyCzech(review, gender);
    }
    catch
    {
        return sanitize(fallback(name, gender, sections));
    }
}
