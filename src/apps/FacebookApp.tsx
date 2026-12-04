import { useState } from 'react';
import { PersonAvatar } from './PersonAvatar';
import { FACEBOOK, fmt, personInfo } from './content';
import { creditFor, fallbackGradient, mediaUrl } from '../instagram/media';

export function FacebookApp ()
{
    const [liked, setLiked] = useState<Record<number, boolean>>({});

    return (
        <div className="fb-feed">
            {FACEBOOK.map((post, i) => {
                const who = personInfo(post.id);
                const url = mediaUrl(post.id, post.kind);
                return (
                    <article key={`${post.id}-${i}`} className="fb-post">
                        <div className="fb-head">
                            <PersonAvatar id={post.id} size={40} />
                            <div><b>{who.name}</b><span>{post.time} · 🌍</span></div>
                        </div>
                        <p className="fb-text">{post.caption}</p>
                        <div className="fb-img" style={{ background: fallbackGradient(i) }}>{url && <img src={url} alt="" />}</div>
                        <div className="fb-counts"><span>👍 {fmt(post.likes + (liked[i] ? 1 : 0))}</span><span>{post.comments} komentářů</span></div>
                        <div className="fb-actions">
                            <button className={liked[i] ? 'on' : ''} onClick={() => setLiked(l => ({ ...l, [i]: !l[i] }))}>👍 To se mi líbí</button>
                            <button>💬 Komentář</button>
                            <button>↗ Sdílet</button>
                        </div>
                        <p className="app-credit">{creditFor(post.id, post.kind)}</p>
                    </article>
                );
            })}
        </div>
    );
}
