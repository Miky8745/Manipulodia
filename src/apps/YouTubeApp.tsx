import { useState } from 'react';
import { PersonAvatar } from './PersonAvatar';
import { YOUTUBE, fmt, personInfo } from './content';
import { creditFor, fallbackGradient, mediaUrl } from '../instagram/media';

const COMMENTS = ['Super video, díky! 👍', 'Tohle jsem potřeboval vidět 😄', 'Odebírám, ať mi nic neuteče.'];

// Video list with a detail view. Videos are stills (no playback in this prototype).
export function YouTubeApp ()
{
    const [open, setOpen] = useState<number | null>(null);
    const [subscribed, setSubscribed] = useState<Record<string, boolean>>({});
    const video = open === null ? null : YOUTUBE[open];

    if (video && open !== null)
    {
        const who = personInfo(video.id);
        const url = mediaUrl(video.id, video.thumb);
        return (
            <div className="yt-detail">
                <button className="app-back" onClick={() => setOpen(null)}>← Zpět na videa</button>
                <div className="yt-player" style={{ background: fallbackGradient(open) }}>
                    {url && <img src={url} alt={video.title} />}
                    <span className="yt-play">▶</span>
                </div>
                <h3>{video.title}</h3>
                <p className="app-muted">{fmt(video.views)} zhlédnutí · {video.time}</p>
                <div className="yt-channel">
                    <PersonAvatar id={video.id} size={36} />
                    <b>{who.name}</b>
                    <button className={subscribed[video.id] ? 'on' : ''} onClick={() => setSubscribed(s => ({ ...s, [video.id]: !s[video.id] }))}>
                        {subscribed[video.id] ? 'Odebíráš' : 'Odebírat'}
                    </button>
                </div>
                <p className="app-credit">{creditFor(video.id, video.thumb)}</p>
                <p className="app-muted">Přehrávání videa tahle verze hry neumí, vidíš jen náhled.</p>
                <h4>Komentáře</h4>
                {COMMENTS.map(c => <p key={c} className="yt-comment">{c}</p>)}
            </div>
        );
    }

    return (
        <div className="yt-list">
            {YOUTUBE.map((v, i) => {
                const who = personInfo(v.id);
                const url = mediaUrl(v.id, v.thumb);
                return (
                    <button key={`${v.id}-${i}`} className="yt-item" onClick={() => setOpen(i)}>
                        <div className="yt-thumb" style={{ background: fallbackGradient(i) }}>
                            {url && <img src={url} alt="" />}
                            <i>{v.duration}</i>
                        </div>
                        <div className="yt-meta">
                            <PersonAvatar id={v.id} size={36} />
                            <div><b>{v.title}</b><span>{who.name} · {fmt(v.views)} zhlédnutí · {v.time}</span></div>
                        </div>
                    </button>
                );
            })}
        </div>
    );
}
