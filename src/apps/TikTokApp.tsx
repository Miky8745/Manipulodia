import { useState } from 'react';
import { PersonAvatar } from './PersonAvatar';
import { TIKTOK, fmt, personInfo } from './content';
import { creditFor, fallbackGradient, mediaUrl } from '../instagram/media';

// Vertical, snap-scrolling feed. The new accounts (e.g. Eliška) appear with the same name as everywhere else.
export function TikTokApp ()
{
    const [liked, setLiked] = useState<Record<number, boolean>>({});
    const [following, setFollowing] = useState<Record<string, boolean>>({});

    return (
        <div className="tt-feed">
            {TIKTOK.map((clip, i) => {
                const who = personInfo(clip.id);
                const url = mediaUrl(clip.id, clip.kind);
                return (
                    <section key={`${clip.id}-${i}`} className="tt-card" style={{ background: fallbackGradient(i) }} onDoubleClick={() => setLiked(l => ({ ...l, [i]: true }))}>
                        {url && <img src={url} alt={clip.caption} />}
                        <div className="tt-shade" />
                        <div className="tt-side">
                            <div className="tt-follow">
                                <PersonAvatar id={clip.id} size={44} />
                                <button onClick={() => setFollowing(f => ({ ...f, [clip.id]: !f[clip.id] }))}>{following[clip.id] ? '✓' : '+'}</button>
                            </div>
                            <button className={liked[i] ? 'on' : ''} onClick={() => setLiked(l => ({ ...l, [i]: !l[i] }))} aria-label="To se mi líbí">♥</button>
                            <span>{fmt(clip.likes + (liked[i] ? 1 : 0))}</span>
                            <button aria-label="Komentáře">💬</button>
                            <span>{fmt(clip.comments)}</span>
                            <button aria-label="Sdílet">↗</button>
                        </div>
                        <div className="tt-info">
                            <b>@{who.handle}</b> <small>{who.name}</small>
                            <p>{clip.caption}</p>
                            <p className="tt-audio">♪ {clip.audio}</p>
                            <p className="app-credit">{creditFor(clip.id, clip.kind)}</p>
                        </div>
                    </section>
                );
            })}
        </div>
    );
}
