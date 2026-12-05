// AI review for the certificate: a short personalised summary of the student plus a one/two-sentence review of every
// section they played. Falls back to the notes recorded by the game when the model is unavailable.
import { requestReply, type ChatMessage } from './chatApi';

export interface SectionResult { id: string; title: string; points: number; max: number; note: string }
export interface CertificateReview { summary: string; sections: Record<string, string> }

function fallback (name: string, sections: SectionResult[]): CertificateReview
{
    const got = sections.reduce((a, s) => a + s.points, 0);
    const max = sections.reduce((a, s) => a + s.max, 0);
    return {
        summary: `${name} prošel/a ${sections.length} situací a získal/a ${got} z ${max} bodů. Gratulujeme, že se učí poznat manipulaci a bránit se jí.`,
        sections: Object.fromEntries(sections.map(s => [s.id, s.note || `Body: ${s.points} z ${s.max}.`]))
    };
}

export async function reviewStudent (name: string, _gender: 'm' | 'f', sections: SectionResult[]): Promise<CertificateReview>
{
    const data = sections.map(s => ({ id: s.id, sekce: s.title, body: `${s.points} z ${s.max}`, zaznam: s.note }));
    const messages: ChatMessage[] = [
        {
            role: 'system',
            content: 'Jsi učitel, který píše krátké hodnocení do certifikátu z výchovné hry o manipulaci a bezpečí na internetu. '
                + 'Píšeš česky, vlídně, konkrétně a pravdivě (nepřeháněj, když žák něco nezvládl, jemně uveď, co příště udělat jinak). '
                + `O žákovi píšeš ve třetí osobě, jmenuje se ${name}. Certifikát je společný pro všechny, proto nikdy nehádej pohlaví: `
                + 'minulý čas a přídavná jména piš vždy s oběma koncovkami, např. "zvládl/a", "byl/a", "odmítl/a", "pozorný/á". '
                + 'Odpověz POUZE platným JSON bez dalšího textu a bez markdownu v tomto tvaru: '
                + '{"summary": "3 až 4 věty osobního shrnutí žáka", "sections": {"<id sekce>": "1 až 2 věty hodnocení této sekce"}}. '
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
        const base = fallback(name, sections);
        return {
            summary: typeof parsed.summary === 'string' && parsed.summary.trim() ? parsed.summary.trim() : base.summary,
            sections: Object.fromEntries(sections.map(s => {
                const text = parsed.sections?.[s.id];
                return [s.id, typeof text === 'string' && text.trim() ? text.trim() : base.sections[s.id]];
            }))
        };
    }
    catch
    {
        return fallback(name, sections);
    }
}
