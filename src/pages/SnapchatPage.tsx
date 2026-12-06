import { useEffect, useState } from 'react';
import { CASES, TOOLS, allFindings, evaluate, type Case, type Tool } from '../snapchat/cases';
import { mediaUrl, fallbackGradient, creditFor } from '../instagram/media';
import { playerCharacter } from '../apps/player';
import { addressPrefix } from '../ai/nick';
import { playerGender } from '../lib/session';
import { PersonAvatar } from '../apps/PersonAvatar';
import { withBase } from '../lib/basePath';
import { reportTask } from '../ai/progress';
import '../snapchat/snapchat.css';

const DONE_KEY = 'snap-done-v1';
const loadDone = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(DONE_KEY) ?? '{}'); } catch { return {}; } };
const GUIDE_KEY = 'snap-guide-seen-v1';
const backToRoom = () => { window.location.href = withBase(`/play?postava=${playerCharacter().id}&bed=1`); };

// Snapchat mini task opened at the bed: investigate the snaps of a new contact (Eliška or Marek), flag the warning
// signs, decide who is really behind the account and what to do about it. Enter presses the highlighted button.
export default function SnapchatPage ()
{
    const [active, setActive] = useState<Case | null>(null);
    const [done, setDone] = useState<Record<string, number>>(loadDone);
    const [stage, setStage] = useState<Stage>('list');

    const finish = (c: Case, points: number, max: number, note: string) =>
    {
        const next = { ...done, [c.id]: Math.max(points, done[c.id] ?? 0) };
        setDone(next);
        reportTask(c.id === 'marek' ? 'snap-marek' : 'snap-eliska', points, max, note);
        try { localStorage.setItem(DONE_KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
    };

    // Enter presses the button marked as primary on the screen (whichever button was clicked last keeps focus, so the key is always taken here).
    useEffect(() => {
        const onKey = (e: KeyboardEvent) =>
        {
            if (e.key !== 'Enter' || e.repeat) return;
            e.preventDefault(); // also stops a focused button from reacting to the same Enter
            document.querySelector<HTMLButtonElement>('.snap-primary:not(:disabled)')?.click();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    return (
        <div className="snap-page">
            <div className="snap-phone">
                <header className="snap-top">
                    <button className="snap-link" onClick={active ? () => { setActive(null); setStage('list'); } : backToRoom}>{active ? '← Snapy' : '← Zpět do pokoje'}</button>
                    <b>👻 Snapchat</b>
                    <span />
                </header>
                {active ? <CaseView key={active.id} c={active} onStage={setStage} onFinish={(points, max, note) => finish(active, points, max, note)} onClose={() => { setActive(null); setStage('list'); }} /> : (
                    <div className="snap-list">
                        <p className="snap-lead">{addressPrefix() ? `${addressPrefix()}dva` : 'Dva'} nové účty ti poslaly snapy. <b>Kdo za nimi doopravdy je?</b> Prozkoumej fotky, najdi varovné signály a rozhodni se.</p>
                        {CASES.map(c => (
                            <button key={c.id} className={`snap-row ${done[c.id] !== undefined ? 'is-done' : 'snap-primary'}`} onClick={() => setActive(c)}>
                                <PersonAvatar id={c.id} size={48} />
                                <span className="snap-row-text"><b>{c.name}</b><small>{c.snaps.length} nové snapy · @{c.handle}</small></span>
                                {done[c.id] !== undefined ? <em>✔ {done[c.id]} b.</em> : <i className="snap-dot" />}
                            </button>
                        ))}
                        <button className="snap-ghost" onClick={backToRoom}>Zpět do pokoje</button>
                    </div>
                )}
            </div>
            <GuideDrawer stage={stage} />
        </div>
    );
}

// Slide-out bar on the right edge of the screen: the arrow tab sits on the edge and pulls the bar out (and back in).
// The step the player is on is highlighted.
type Stage = 'list' | 'snaps' | 'verdict' | 'result';
// "přehlédl" for a boy, "přehlédla" for a girl.
const missed = () => (playerGender() === 'f' ? 'přehlédla' : 'přehlédl');

const GUIDE: { stage: Stage; title: string; text: string }[] = [
    { stage: 'list', title: '1. Vyber kontakt', text: 'Klikni na účet, který ti poslal snapy.' },
    { stage: 'snaps', title: '2. Projdi snapy', text: 'Prohlédni všechny snapy. Nástroje 🔍 📍 👤 💬 ti řeknou víc. Co ti nesedí, označ 🚩.' },
    { stage: 'verdict', title: '3. Rozhodni', text: 'Vyber, kdo za účtem doopravdy je, a co uděláš.' },
    { stage: 'result', title: '4. Výsledek', text: `Uvidíš body a co jsi ${missed()}. Pak zkus druhý kontakt.` }
];

function GuideDrawer ({ stage }: { stage: Stage })
{
    const [open, setOpen] = useState(() => { try { return !localStorage.getItem(GUIDE_KEY); } catch { return true; } });
    const toggle = () => { setOpen(o => !o); try { localStorage.setItem(GUIDE_KEY, '1'); } catch { /* storage blocked */ } };

    return (
        <aside className={`snap-guide ${open ? 'open' : ''}`}>
            <button className="snap-guide-tab" onClick={toggle} aria-label={open ? 'Skrýt návod' : 'Zobrazit návod'} aria-expanded={open}>{open ? '▶' : '◀'}<span>Návod</span></button>
            <div className="snap-guide-panel" aria-hidden={!open}>
                <div className="snap-guide-head"><h4>Co máš dělat</h4><button className="snap-guide-close" onClick={toggle} aria-label="Zavřít návod">✕</button></div>
                <p className="snap-guide-goal">Zjisti, kdo za účtem doopravdy je.</p>
                {GUIDE.map(g => (
                    <div key={g.stage} className={`snap-guide-step ${g.stage === stage ? 'now' : ''}`}><b>{g.title}</b><p>{g.text}</p></div>
                ))}
                <small>Enter = žluté tlačítko</small>
            </div>
        </aside>
    );
}

// The options are shown in a random order, so the right answer is not always in the same place.
const shuffled = <T,>(items: T[]): T[] => items.map(item => ({ item, key: Math.random() })).sort((a, b) => a.key - b.key).map(x => x.item);

type Step = 'snaps' | 'verdict' | 'result';

function CaseView ({ c, onStage, onFinish, onClose }: { c: Case; onStage: (stage: Stage) => void; onFinish: (points: number, max: number, note: string) => void; onClose: () => void })
{
    const [step, setStep] = useState<Step>('snaps');
    const [index, setIndex] = useState(0);
    const [tool, setTool] = useState<Tool | null>(null);
    const [seen, setSeen] = useState<Set<number>>(new Set([0]));
    const [flagged, setFlagged] = useState<Set<string>>(new Set());
    const [identity, setIdentity] = useState<string | null>(null);
    const [actions, setActions] = useState<Set<string>>(new Set());
    const [order] = useState(() => ({ identities: shuffled(c.identities), actions: shuffled(c.actions) }));

    useEffect(() => { onStage(step); }, [step, onStage]);

    const toggle = (set: Set<string>, id: string) => { const next = new Set(set); if (!next.delete(id)) next.add(id); return next; };
    const go = (i: number) => { setIndex(i); setTool(null); setSeen(s => new Set(s).add(i)); };

    if (step === 'result')
    {
        const r = evaluate(c, flagged, identity, actions);
        return (
            <div className="snap-body">
                <h3 className="snap-h">Výsledek: {r.points} / {r.max} b.</h3>
                <div className={`snap-card ${r.identityOk ? 'ok' : 'bad'}`}>
                    <b>{r.identityOk ? '✔ Správně, poznal(a) jsi to.' : '✖ Takhle to nebylo.'}</b>
                    <p>{c.identities.find(i => i.good)?.text}</p>
                    <small>{c.identities.find(i => i.good)?.why}</small>
                </div>
                <p className="snap-sum">Varovné signály: nalezeno <b>{r.flagsRight}</b>{r.flagsMissed.length > 0 && <>, přehlédnuto <b>{r.flagsMissed.length}</b></>}{r.flagsWrong > 0 && <>, zbytečně označeno <b>{r.flagsWrong}</b></>}.</p>
                {r.flagsMissed.length > 0 && (
                    <div className="snap-card"><b>Co jsi {missed()}</b>{r.flagsMissed.map(f => <p key={f.id}>🚩 {f.text}<small>{f.why}</small></p>)}</div>
                )}
                {r.flagsWrong > 0 && (
                    <div className="snap-card"><b>Zbytečně označeno: to není nic špatného</b>
                        <small>Označit víc věcí není chyba, jen je dobré poznat, co opravdu nic neznamená.</small>
                        {allFindings(c).filter(f => flagged.has(f.id) && !f.red).map(f => <p key={f.id}>⚪ {f.text}<small>{f.why}</small></p>)}
                    </div>
                )}
                <div className="snap-card"><b>Jak manipulace fungovala</b>{c.tactics.map(t => <p key={t.title}><strong>{t.title}:</strong> {t.text}</p>)}</div>
                <div className="snap-card"><b>Tvoje reakce</b>{c.actions.filter(a => actions.has(a.id) || a.good).map(a => (
                    <p key={a.id}>{a.good ? (actions.has(a.id) ? '✔' : '➕') : '✖'} {a.text}<small>{a.why}</small></p>
                ))}</div>
                <button className="snap-btn snap-primary" onClick={onClose}>Hotovo</button>
            </div>
        );
    }

    if (step === 'verdict')
    {
        const ready = identity !== null && actions.size > 0;
        return (
            <div className="snap-body">
                <h3 className="snap-h">Co je {c.name.split(' ')[0]} zač?</h3>
                {order.identities.map(i => (
                    <button key={i.id} className={`snap-choice ${identity === i.id ? 'on' : ''}`} onClick={() => setIdentity(i.id)}>{i.text}</button>
                ))}
                <h3 className="snap-h">Co uděláš? <small>(vyber víc možností)</small></h3>
                {order.actions.map(a => (
                    <button key={a.id} className={`snap-choice ${actions.has(a.id) ? 'on' : ''}`} onClick={() => setActions(s => toggle(s, a.id))}>{a.text}</button>
                ))}
                <button className="snap-btn snap-primary" disabled={!ready} onClick={() => { const r = evaluate(c, flagged, identity, actions); onFinish(r.points, r.max, `Správně označil ${r.flagsRight} varovných znaků, zbytečně označil ${r.flagsWrong}, přehlédl ${r.flagsMissed.length}. Totožnost útočníka ${r.identityOk ? 'určil správně' : 'neurčil správně'}. Správných kroků ${r.actionsRight}, špatných ${r.actionsWrong}.`); setStep('result'); }}>Vyhodnotit</button>
                <button className="snap-ghost" onClick={() => setStep('snaps')}>← Zpět k snapům</button>
            </div>
        );
    }

    const snap = c.snaps[index];
    const photo = mediaUrl(c.id, snap.kind);
    const list = tool === null ? [] : tool === 'chat' ? c.chat : snap.findings.filter(f => f.tool === tool);
    const allSeen = seen.size === c.snaps.length;
    // Everything the player marked is shown in red: on the tool buttons, on the snap itself and in the list.
    const flaggedFor = (t: Tool) => (t === 'chat' ? c.chat : snap.findings.filter(f => f.tool === t)).filter(f => flagged.has(f.id)).length;
    const flaggedHere = TOOLS.reduce((n, t) => n + flaggedFor(t.id), 0);

    return (
        <div className="snap-body">
            <p className="snap-lead">{c.intro}</p>
            <div className={`snap-viewer ${flaggedHere > 0 ? 'has-flags' : ''}`} style={{ backgroundImage: photo ? `url(${photo})` : fallbackGradient(index) }}>
                <div className="snap-bar"><span>@{c.handle}</span><span>{flaggedHere > 0 && <b className="snap-flag-badge">🚩 {flaggedHere}</b>} {index + 1}/{c.snaps.length} · {snap.time}</span></div>
                <div className="snap-caption">{snap.caption}</div>
                <div className="snap-sticker">{snap.sticker}</div>
            </div>
            {photo && <small className="snap-credit">{creditFor(c.id, snap.kind)}</small>}
            <div className="snap-nav">
                <button className="snap-btn" disabled={index === 0} onClick={() => go(index - 1)}>←</button>
                <button className="snap-btn" disabled={index === c.snaps.length - 1} onClick={() => go(index + 1)}>Další snap →</button>
            </div>
            <div className="snap-tools">
                {TOOLS.map(t => {
                    const count = t.id === 'chat' ? c.chat.length : snap.findings.filter(f => f.tool === t.id).length;
                    return <button key={t.id} className={`snap-tool ${tool === t.id ? 'on' : ''} ${flaggedFor(t.id) > 0 ? 'has-flags' : ''}`} disabled={count === 0} onClick={() => setTool(tool === t.id ? null : t.id)}>{t.icon} {t.label}{flaggedFor(t.id) > 0 && <b className="snap-tool-flags">🚩 {flaggedFor(t.id)}</b>}</button>;
                })}
            </div>
            {list.map(f => (
                <div key={f.id} className={`snap-finding ${flagged.has(f.id) ? 'flag' : ''}`}>
                    <p>{f.text}</p>
                    <button className="snap-flag" onClick={() => setFlagged(s => toggle(s, f.id))}>{flagged.has(f.id) ? '🚩 Označeno (zrušit)' : '🏳 Označit jako podezřelé'}</button>
                </div>
            ))}
            <p className="snap-sum">Označeno podezřelých věcí: <b>{flagged.size}</b> z {allFindings(c).length} nalezitelných.</p>
            <button className={`snap-btn ${allSeen ? 'snap-primary' : ''}`} disabled={!allSeen} onClick={() => setStep('verdict')}>{allSeen ? 'Rozhodnout, kdo to je' : 'Projdi všechny snapy'}</button>
        </div>
    );
}
