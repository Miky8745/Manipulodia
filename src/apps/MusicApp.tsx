import { useEffect, useState } from 'react';
import { MUSIC } from './content';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// Playlist with a simulated player (progress bar only; no audio in this prototype).
export function MusicApp ()
{
    const [current, setCurrent] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [pos, setPos] = useState(0);
    const track = MUSIC[current];

    useEffect(() => {
        if (!playing) return;
        const timer = window.setInterval(() => setPos(p => p + 1), 1000);
        return () => window.clearInterval(timer);
    }, [playing]);

    useEffect(() => {
        if (pos >= track.length) { setPos(0); setCurrent(c => (c + 1) % MUSIC.length); }
    }, [pos, track.length]);

    const choose = (i: number) => { setCurrent(i); setPos(0); setPlaying(true); };

    return (
        <div className="mu-app">
            <div className="mu-now">
                <div className="mu-cover" style={{ background: `linear-gradient(135deg, hsl(${track.hue} 70% 55%), hsl(${(track.hue + 60) % 360} 70% 35%))` }}>♪</div>
                <div className="mu-info"><b>{track.title}</b><span>{track.artist}</span></div>
                <div className="mu-bar"><i style={{ width: `${(pos / track.length) * 100}%` }} /></div>
                <div className="mu-time"><span>{clock(pos)}</span><span>{clock(track.length)}</span></div>
                <div className="mu-controls">
                    <button onClick={() => choose((current + MUSIC.length - 1) % MUSIC.length)} aria-label="Předchozí">⏮</button>
                    <button className="main" onClick={() => setPlaying(p => !p)} aria-label={playing ? 'Pauza' : 'Přehrát'}>{playing ? '⏸' : '▶'}</button>
                    <button onClick={() => choose((current + 1) % MUSIC.length)} aria-label="Další">⏭</button>
                </div>
                <p className="app-muted">Zvuk tahle verze hry nepřehrává, jde o ukázku přehrávače.</p>
            </div>
            <div className="mu-list">
                {MUSIC.map((t, i) => (
                    <button key={t.title} className={i === current ? 'on' : ''} onClick={() => choose(i)}>
                        <span>{i + 1}</span><b>{t.title}</b><small>{t.artist}</small><time>{clock(t.length)}</time>
                    </button>
                ))}
            </div>
        </div>
    );
}
