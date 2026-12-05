import { useEffect, useRef, useState } from 'react';
import { EventBus } from '../game/EventBus';

interface Notice { kind: 'start' | 'done'; title: string; id: number }

// Pop-up for 3 s: names the section when the player steps into it, and says "Sekce dokončena" when it is finished.
export function SectionNotice ()
{
    const [notice, setNotice] = useState<Notice | null>(null);
    const timer = useRef<number | undefined>(undefined);

    useEffect(() => {
        let n = 0;
        const onNotice = (data: { kind: 'start' | 'done'; title: string }) => {
            window.clearTimeout(timer.current);
            setNotice({ ...data, id: ++n });
            timer.current = window.setTimeout(() => setNotice(null), 3000);
        };
        EventBus.on('section-notice', onNotice);
        return () => { EventBus.off('section-notice', onNotice); window.clearTimeout(timer.current); };
    }, []);

    if (!notice) return null;
    return (
        <div key={notice.id} className={`section-notice section-notice-${notice.kind}`}>
            <div className="section-notice-label">{notice.kind === 'done' ? '✔ Sekce dokončena' : 'Sekce'}</div>
            <div className="section-notice-title">{notice.title}</div>
        </div>
    );
}
