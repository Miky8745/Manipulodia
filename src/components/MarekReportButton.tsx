import { useState } from 'react';
import { contactTranscript, type DmUser } from '../instagram/dm';
import { useContactRating } from '../instagram/judge';
import { REPORT_THRESHOLD, submitMarekReport } from '../instagram/report';

type Stage = 'hidden' | 'write' | 'sending' | 'done';

// The 🚩 button in Marek's chat header (Instagram and WhatsApp): shows up once the player has sent
// him REPORT_THRESHOLD messages and he hasn't been reported yet. Clicking it opens a text field for
// the player's own write-up of what's wrong, which gets graded (report.ts) and shown as a pop-up -
// same score + reason layout as the other contacts/the old man in the park. Reporting from either app
// scores and ends the conversation everywhere, since the rating is stored once per contact id, not
// per app.
export function MarekReportButton ({ user }: { user: DmUser })
{
    const rating = useContactRating(user.id);
    const [stage, setStage] = useState<Stage>('hidden');
    const [text, setText] = useState('');
    const [result, setResult] = useState<{ score: number; reason: string } | null>(null);
    const [error, setError] = useState<string | null>(null);

    if (user.id !== 'marek') return null;

    const canReport = !rating && contactTranscript(user).player >= REPORT_THRESHOLD;
    if (!canReport && stage === 'hidden') return null;

    const close = () => { setStage('hidden'); setText(''); setError(null); };

    const submit = async () =>
    {
        const written = text.trim();
        if (!written) return;
        setStage('sending');
        setError(null);
        try
        {
            const graded = await submitMarekReport(contactTranscript(user).text, written);
            if (!graded) { setError('Nahlášení se nepodařilo vyhodnotit. Zkus to prosím znovu.'); setStage('write'); return; }
            setResult(graded);
            setStage('done');
        }
        catch { setError('Nahlášení se nepodařilo odeslat. Zkus to prosím znovu.'); setStage('write'); }
    };

    return (
        <>
            {canReport && (
                <button className="report-flag-btn" title="Nahlásit konverzaci" aria-label="Nahlásit konverzaci" onClick={() => setStage('write')}>
                    🚩
                </button>
            )}
            {(stage === 'write' || stage === 'sending') && (
                <div className="report-modal-backdrop" onClick={close}>
                    <div className="report-modal" onClick={e => e.stopPropagation()}>
                        <h4>Co je na téhle konverzaci špatně?</h4>
                        <p className="report-modal-hint">Popiš vlastními slovy, co ti na rozhovoru s Markem vadí.</p>
                        <textarea
                            value={text}
                            onChange={e => setText(e.target.value)}
                            placeholder="Napiš, co tě zarazilo..."
                            disabled={stage === 'sending'}
                            autoFocus
                        />
                        {error && <div className="report-modal-error">{error}</div>}
                        <div className="report-modal-actions">
                            <button type="button" onClick={close} disabled={stage === 'sending'}>Zpět</button>
                            <button type="button" onClick={submit} disabled={stage === 'sending' || !text.trim()}>
                                {stage === 'sending' ? 'Odesílám…' : 'Odeslat'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {stage === 'done' && result && (
                <div className="report-modal-backdrop" onClick={close}>
                    <div className="contact-rating report-result" onClick={e => e.stopPropagation()}>
                        <div className="contact-rating-label">Nahlášení vyhodnoceno</div>
                        <div className={`contact-rating-score ${result.score >= 0 ? 'contact-toast-positive' : 'contact-toast-negative'}`}>
                            Skóre: {result.score > 0 ? `+${result.score}` : result.score}
                        </div>
                        <div className="contact-rating-reason">{result.reason}</div>
                        <button type="button" className="report-modal-close" onClick={close}>Zavřít</button>
                    </div>
                </div>
            )}
        </>
    );
}
