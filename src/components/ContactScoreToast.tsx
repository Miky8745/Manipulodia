import { useEffect, useRef, useState } from 'react';
import { CONTACT_SCORED_EVENT, type ContactScored } from '../instagram/judge';

// Shown over the chat apps when the referee has rated a contact (Eliška, the contest, Marek): score and the reason.
export function ContactScoreToast ()
{
    const [scored, setScored] = useState<(ContactScored & { id: number }) | null>(null);
    const timer = useRef<number | undefined>(undefined);

    useEffect(() => {
        let n = 0;
        const onScored = (e: Event) => {
            window.clearTimeout(timer.current);
            setScored({ ...(e as CustomEvent<ContactScored>).detail, id: ++n });
            timer.current = window.setTimeout(() => setScored(null), 9000);
        };
        window.addEventListener(CONTACT_SCORED_EVENT, onScored);
        return () => { window.removeEventListener(CONTACT_SCORED_EVENT, onScored); window.clearTimeout(timer.current); };
    }, []);

    if (!scored) return null;
    return (
        <div key={scored.id} className="contact-toast" onClick={() => setScored(null)}>
            <div className="contact-toast-label">✔ Hotovo: {scored.name}</div>
            <div className={`contact-toast-score ${scored.score >= 0 ? 'contact-toast-positive' : 'contact-toast-negative'}`}>
                Skóre: {scored.score > 0 ? `+${scored.score}` : scored.score} / 5
            </div>
            {scored.reason && <div className="contact-toast-reason">{scored.reason}</div>}
        </div>
    );
}
