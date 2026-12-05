import { useState } from 'react';
import './guideDrawer.css';

export interface GuideStep { title: string; text: string }

// Slide-out "Návod" bar on the right edge (same idea as the Snapchat one): the arrow tab sits on the edge and pulls
// the bar out and back in. It opens by itself the first time (per storageKey), then remembers it was seen.
export function GuideDrawer ({ storageKey, goal, steps, theme }: { storageKey: string; goal: string; steps: GuideStep[]; theme: 'instagram' | 'whatsapp' | 'sms' })
{
    const [open, setOpen] = useState(() => { try { return !localStorage.getItem(storageKey); } catch { return true; } });
    const toggle = () => { setOpen(o => !o); try { localStorage.setItem(storageKey, '1'); } catch { /* storage blocked */ } };

    return (
        <aside className={`app-guide theme-${theme} ${open ? 'open' : ''}`}>
            <button className="app-guide-tab" onClick={toggle} aria-label={open ? 'Skrýt návod' : 'Zobrazit návod'} aria-expanded={open}>{open ? '▶' : '◀'}<span>Návod</span></button>
            <div className="app-guide-panel" aria-hidden={!open}>
                <div className="app-guide-head"><h4>Co máš dělat</h4><button className="app-guide-close" onClick={toggle} aria-label="Zavřít návod">✕</button></div>
                <p className="app-guide-goal">{goal}</p>
                {steps.map(s => <div key={s.title} className="app-guide-step"><b>{s.title}</b><p>{s.text}</p></div>)}
            </div>
        </aside>
    );
}
