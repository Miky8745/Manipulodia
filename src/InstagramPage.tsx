import { useState } from 'react';
import './InstagramPage.css';

const icon = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const Heart = ({ filled }: { filled?: boolean }) => <svg {...icon} fill={filled ? 'currentColor' : 'none'}><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z" /></svg>;
const Comment = () => <svg {...icon}><path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 20.5l1.7-5.4A8.5 8.5 0 1 1 21 11.5z" /></svg>;
const Send = () => <svg {...icon}><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" /></svg>;
const Home = () => <svg {...icon}><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z" /></svg>;
const Search = () => <svg {...icon}><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>;
const Plus = () => <svg {...icon}><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M12 8v8M8 12h8" /></svg>;
const User = () => <svg {...icon}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>;

interface Post { user: string; caption: string; likes: number; time: string; colors: [string, string]; }

const STORIES = ['tadeas', 'zena', 'alzak', 'lukas', 'mikulas', 'robot'];
const POSTS: Post[] = [
    { user: 'tadeas', caption: 'Dnes v parku na lavičce. Klid a pohoda.', likes: 128, time: 'před 2 hodinami', colors: ['#7fd8ff', '#2f9bc9'] },
    { user: 'robot', caption: 'Nevěř všemu, co na internetu vidíš.', likes: 342, time: 'před 5 hodinami', colors: ['#feda75', '#d62976'] },
    { user: 'zena', caption: 'Nový den, nová hra.', likes: 87, time: 'včera', colors: ['#962fbf', '#4f5bd5'] }
];

const gradient = ([a, b]: [string, string]) => `linear-gradient(135deg, ${a}, ${b})`;

function PostCard ({ post }: { post: Post })
{
    const [liked, setLiked] = useState(false);

    return (
        <article>
            <div className="ig-post-head">
                <div className="ig-avatar" style={{ background: gradient(post.colors) }} />
                {post.user}
            </div>
            <div className="ig-post-img" style={{ background: gradient(post.colors) }} onDoubleClick={() => setLiked(true)} />
            <div className="ig-actions">
                <button className={liked ? 'ig-liked' : ''} onClick={() => setLiked(l => !l)} aria-label="To se mi líbí"><Heart filled={liked} /></button>
                <button aria-label="Komentář"><Comment /></button>
                <button aria-label="Sdílet"><Send /></button>
            </div>
            <div className="ig-body">
                <strong>{post.likes + (liked ? 1 : 0)} lajků</strong>
                <div><strong>{post.user}</strong> {post.caption}</div>
                <div className="ig-muted">{post.time}</div>
            </div>
        </article>
    );
}

function InstagramPage ()
{
    return (
        <div className="ig-page">
            <div className="ig-phone">
                <header className="ig-header">
                    <button className="ig-back" onClick={() => window.history.back()}>← Zpět do hry</button>
                    <span className="ig-brand">Instagram</span>
                    <span className="ig-icons"><Heart /><Send /></span>
                </header>
                <div className="ig-stories">
                    {STORIES.map((name, i) => (
                        <div className="ig-story" key={name}>
                            <div className="ig-story-ring"><div style={{ background: gradient(POSTS[i % POSTS.length].colors) }} /></div>
                            {name}
                        </div>
                    ))}
                </div>
                {POSTS.map(post => <PostCard key={post.user} post={post} />)}
                <nav className="ig-nav"><Home /><Search /><Plus /><Heart /><User /></nav>
            </div>
        </div>
    );
}

export default InstagramPage;
