import { useState } from 'react';
import { GAMES } from './content';

export function GamesApp ()
{
    const [open, setOpen] = useState<number | null>(null);
    const game = open === null ? null : GAMES[open];

    if (game)
    {
        return (
            <div className="gm-detail">
                <button className="app-back" onClick={() => setOpen(null)}>← Zpět na hry</button>
                <div className="gm-icon big">{game.icon}</div>
                <h3>{game.name}</h3>
                <p className="app-muted">{game.genre} · ★ {game.rating.toString().replace('.', ',')}</p>
                <p>{game.desc}</p>
                <button className="gm-play" disabled>Hrát</button>
                <p className="app-muted">Hry se v téhle verzi nespouští, jde o ukázku katalogu.</p>
            </div>
        );
    }

    return (
        <div className="gm-grid">
            {GAMES.map((g, i) => (
                <button key={g.name} className="gm-card" onClick={() => setOpen(i)}>
                    <div className="gm-icon">{g.icon}</div>
                    <b>{g.name}</b>
                    <span>{g.genre} · ★ {g.rating.toString().replace('.', ',')}</span>
                </button>
            ))}
        </div>
    );
}
