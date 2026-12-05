import { useEffect, useState } from 'react';
import { CHARACTERS } from '../lib/characters';
import posts from '../instagram/posts.json';
import { MessagesView } from '../components/InstagramMessages';
import { RequestsView, REQUEST_USERS } from '../components/InstagramRequests';
import { useDmThreads, type Kind } from '../instagram/dm';
import { creditFor, fallbackGradient, mediaUrl } from '../instagram/media';
import { playerCharacter } from '../apps/player';
import { NotificationBar } from '../notify/NotificationBar';
import { ContactScoreToast } from '../components/ContactScoreToast';
import { useIncomingMessages } from '../notify/useIncomingMessages';
import { withBase } from '../lib/basePath';
import { useLockScroll } from '../lib/useLockScroll';
import { useAutoCloseOnlineQuest } from '../apps/useAutoCloseOnlineQuest';
import { GuideDrawer, type GuideStep } from '../components/GuideDrawer';
import './InstagramPage.css';

const IG_GUIDE: GuideStep[] = [
    { title: '1. Žádosti o sledování', text: 'Klikni na ❤ vpravo nahoře. Prohlédni si nové účty a rozhodni, koho přijmeš a koho smažeš.' },
    { title: '2. Zprávy', text: 'Klikni na ✈ vpravo nahoře a otevři zprávy. Piš si s novými kontakty a všímej si, co po tobě chtějí.' },
    { title: '3. Rozhodni', text: 'Když ti něco nesedí, přestaň psát a kontakt nahlas. Nic není podezřelé samo o sebe, rozhoduj podle souvislostí.' },
    { title: '4. Hotovo', text: 'Až dokončíš všechny kontakty, vrať se tlačítkem „Zpět na PC“ a pokračuj na WhatsApp.' }
];

const fallback = fallbackGradient;

interface Entry
{
    id: string; name: string;
    post: { caption: string; likes: number; comments: number; time: string };
    reel: { caption: string; audio: string };
    story: { caption: string };
}
const ENTRIES = posts as unknown as Entry[];

const icon = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const Heart = ({ filled }: { filled?: boolean }) => <svg {...icon} fill={filled ? 'currentColor' : 'none'}><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z" /></svg>;
const Comment = () => <svg {...icon}><path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 20.5l1.7-5.4A8.5 8.5 0 1 1 21 11.5z" /></svg>;
const Send = () => <svg {...icon}><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" /></svg>;
const Save = () => <svg {...icon}><path d="M19 21 12 16 5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1z" /></svg>;
const Home = ({ active }: { active?: boolean }) => <svg {...icon} fill={active ? 'currentColor' : 'none'}><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z" /></svg>;
const Reels = ({ active }: { active?: boolean }) => <svg {...icon} fill={active ? 'currentColor' : 'none'}><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M3 9h18M9 3l3 6M15 3l3 6" /><path d="m10 13 5 3-5 3z" fill="currentColor" /></svg>;
const Search = () => <svg {...icon}><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>;
const Plus = () => <svg {...icon}><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M12 8v8M8 12h8" /></svg>;
const Dots = () => <svg {...icon}><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></svg>;

// Frame 0 (front-facing idle pose) of the character's pixel-art sheet.
function Avatar ({ id, size }: { id: string; size: number })
{
    const sheet = CHARACTERS.find(c => c.id === id)!.sheetUrl;
    return <div className="ig-avatar" style={{ width: size, height: size, backgroundImage: `url(${sheet})` }} />;
}

function StoryViewer ({ index, onClose, onNavigate }: { index: number; onClose: () => void; onNavigate: (i: number) => void })
{
    const entry = ENTRIES[index];
    const slides: { kind: Kind; caption: string }[] = [
        { kind: 'story', caption: entry.story.caption },
        { kind: 'reel', caption: entry.reel.caption }
    ];
    const [slide, setSlide] = useState(0);

    const next = () =>
    {
        if (slide < slides.length - 1) setSlide(slide + 1);
        else if (index < ENTRIES.length - 1) { setSlide(0); onNavigate(index + 1); }
        else onClose();
    };
    const prev = () =>
    {
        if (slide > 0) setSlide(slide - 1);
        else if (index > 0) { setSlide(0); onNavigate(index - 1); }
    };

    useEffect(() => {
        const timer = window.setTimeout(next, 5000);
        const onKey = (e: KeyboardEvent) =>
        {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowRight') next();
            if (e.key === 'ArrowLeft') prev();
        };
        window.addEventListener('keydown', onKey);
        return () => { window.clearTimeout(timer); window.removeEventListener('keydown', onKey); };
    });

    const url = mediaUrl(entry.id, slides[slide].kind);

    return (
        <div className="ig-story-viewer">
            <div className="ig-story-frame" style={{ background: fallback(index) }}>
                {url && <img src={url} alt="" />}
                <div className="ig-story-bars">
                    {slides.map((_, i) => (
                        <div key={`${index}-${i}`} className="ig-story-bar">
                            <div className={i < slide ? 'done' : i === slide ? 'run' : ''} />
                        </div>
                    ))}
                </div>
                <div className="ig-story-head"><Avatar id={entry.id} size={32} /><b>{entry.id}</b><button onClick={onClose} aria-label="Zavřít">✕</button></div>
                <div className="ig-story-caption">{slides[slide].caption}</div>
                <div className="ig-credit story">{creditFor(entry.id, slides[slide].kind)}</div>
                <div className="ig-story-tap left" onClick={prev} />
                <div className="ig-story-tap right" onClick={next} />
            </div>
        </div>
    );
}

function PostCard ({ entry, index }: { entry: Entry; index: number })
{
    const [liked, setLiked] = useState(false);
    const [saved, setSaved] = useState(false);
    const url = mediaUrl(entry.id, 'post');

    return (
        <article className="ig-post">
            <div className="ig-post-head">
                <div className="ig-story-ring small"><Avatar id={entry.id} size={32} /></div>
                <div><b>{entry.id}</b><span className="ig-muted"> • {entry.post.time}</span></div>
                <span className="ig-spacer" /><Dots />
            </div>
            <div className="ig-post-img" style={{ background: fallback(index) }} onDoubleClick={() => setLiked(true)}>
                {url && <img src={url} alt={entry.post.caption} />}
            </div>
            <div className="ig-actions">
                <button className={liked ? 'ig-liked' : ''} onClick={() => setLiked(l => !l)} aria-label="To se mi líbí"><Heart filled={liked} /></button>
                <button aria-label="Komentář"><Comment /></button>
                <button aria-label="Sdílet"><Send /></button>
                <span className="ig-spacer" />
                <button className={saved ? 'ig-saved' : ''} onClick={() => setSaved(s => !s)} aria-label="Uložit"><Save /></button>
            </div>
            <div className="ig-body">
                <b>{entry.post.likes + (liked ? 1 : 0)} lajků</b>
                <div><b>{entry.id}</b> {entry.post.caption}</div>
                <div className="ig-muted">Zobrazit všech {entry.post.comments} komentářů</div>
                <div className="ig-credit">{creditFor(entry.id, 'post')}</div>
            </div>
        </article>
    );
}

function ReelCard ({ entry, index }: { entry: Entry; index: number })
{
    const [liked, setLiked] = useState(false);
    const [following, setFollowing] = useState(false);
    const url = mediaUrl(entry.id, 'reel');

    return (
        <section className="ig-reel" style={{ background: fallback(index + 2) }} onDoubleClick={() => setLiked(true)}>
            {url && <img src={url} alt={entry.reel.caption} />}
            <div className="ig-reel-side">
                <button className={liked ? 'ig-liked' : ''} onClick={() => setLiked(l => !l)} aria-label="To se mi líbí"><Heart filled={liked} /></button>
                <span>{entry.post.likes * 3 + (liked ? 1 : 0)}</span>
                <button aria-label="Komentář"><Comment /></button>
                <span>{entry.post.comments}</span>
                <button aria-label="Sdílet"><Send /></button>
            </div>
            <div className="ig-reel-info">
                <div className="ig-reel-user"><Avatar id={entry.id} size={32} /><b>{entry.id}</b>
                    <button onClick={() => setFollowing(f => !f)}>{following ? 'Sleduješ' : 'Sledovat'}</button>
                </div>
                <div>{entry.reel.caption}</div>
                <div className="ig-reel-audio">♪ {entry.reel.audio}</div>
                <div className="ig-credit">{creditFor(entry.id, 'reel')}</div>
            </div>
        </section>
    );
}

function InstagramPage ()
{
    const [tab, setTab] = useState<'home' | 'reels'>('home');
    const [story, setStory] = useState<number | null>(null);
    const [messagesOpen, setMessagesOpen] = useState(() => new URLSearchParams(window.location.search).has('thread'));
    const [requestsOpen, setRequestsOpen] = useState(false);
    const [answers, setAnswers] = useState<Record<string, 'accepted' | 'deleted'>>({});
    const pending = REQUEST_USERS.filter(u => !answers[u.id]).length;
    const [player] = useState(playerCharacter);
    const dm = useDmThreads(player.gender);
    // ?thread=... (from a notice) opens that conversation straight away.
    const initialThread = new URLSearchParams(window.location.search).get('thread');
    useIncomingMessages(player.gender, 'ig');
    useLockScroll();
    useAutoCloseOnlineQuest(player.id);

    return (
        <div className="ig-page">
            <NotificationBar />
            <ContactScoreToast />
            <div className="ig-phone">
                {messagesOpen ? <MessagesView dm={dm} player={player.gender} initialId={initialThread} onClose={() => setMessagesOpen(false)} /> : requestsOpen ? <RequestsView onClose={() => setRequestsOpen(false)} answers={answers} setAnswer={(id, a) => setAnswers(prev => ({ ...prev, [id]: a }))} /> : (<>
                <header className="ig-header">
                    <button className="ig-back ig-back-pc" onClick={() => { window.location.href = withBase(`/play?postava=${player.id}&pc=1`); }}>← Zpět na PC</button>
                    <span className="ig-brand">Instagram</span>
                    <span className="ig-icons">
                        <button className="ig-heart-button" onClick={() => setRequestsOpen(true)} aria-label="Žádosti o sledování">
                            <Heart />
                            {pending > 0 && <i className="ig-heart-badge">{pending}</i>}
                        </button>
                        <button className="ig-msg-button" onClick={() => setMessagesOpen(true)} aria-label="Zprávy">
                            <Send />
                            {dm.unreadCount > 0 && <i className="ig-msg-badge">{dm.unreadCount}</i>}
                        </button>
                    </span>
                </header>

                {tab === 'home' ? (
                    <div className="ig-scroll">
                        <div className="ig-stories">
                            {ENTRIES.map((e, i) => (
                                <button className="ig-story" key={e.id} onClick={() => setStory(i)}>
                                    <div className="ig-story-ring"><Avatar id={e.id} size={56} /></div>
                                    <span>{e.id}</span>
                                </button>
                            ))}
                        </div>
                        {ENTRIES.map((e, i) => <PostCard key={e.id} entry={e} index={i} />)}
                    </div>
                ) : (
                    <div className="ig-reels">
                        {ENTRIES.map((e, i) => <ReelCard key={e.id} entry={e} index={i} />)}
                    </div>
                )}

                <nav className="ig-nav">
                    <button onClick={() => setTab('home')} aria-label="Domů"><Home active={tab === 'home'} /></button>
                    <button aria-label="Hledat"><Search /></button>
                    <button aria-label="Přidat"><Plus /></button>
                    <button onClick={() => setTab('reels')} aria-label="Reels"><Reels active={tab === 'reels'} /></button>
                    <button aria-label="Profil"><Avatar id={player.id} size={26} /></button>
                </nav>
                </>)}
            </div>

            {story !== null && <StoryViewer key={story} index={story} onClose={() => setStory(null)} onNavigate={setStory} />}
            <GuideDrawer storageKey="ig-guide-seen-v1" goal="Zjisti, kdo ti na Instagramu doopravdy píše, a nenech se zmanipulovat." steps={IG_GUIDE} theme="instagram" />
        </div>
    );
}

export default InstagramPage;
