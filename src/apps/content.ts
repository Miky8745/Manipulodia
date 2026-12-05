import posts from '../instagram/posts.json';
import { DM_USERS, type Kind } from '../instagram/dm';
import { CHARACTERS } from '../lib/characters';
import { KINDS, mediaUrl } from '../instagram/media';

// One account of the game: the ten avatars (posts.json) and the new accounts (dm-users.json).
interface PostEntry
{
    id: string; name: string;
    post: { caption: string; likes: number; comments: number; time: string };
    reel: { caption: string; audio: string };
    story: { caption: string };
}
const ENTRIES = posts as unknown as PostEntry[];

export function personInfo (id: string): { name: string; handle: string }
{
    const user = DM_USERS.find(u => u.id === id);
    if (user) return { name: user.name, handle: user.handle };
    return { name: CHARACTERS.find(c => c.id === id)?.label ?? id, handle: id };
}

export interface Clip { id: string; kind: Kind; caption: string; audio: string; likes: number; comments: number; time: string; }

// Account ids with the new accounts mixed in between the avatars, so every app shows both.
function interleave<T> (a: T[], b: T[]): T[]
{
    const out: T[] = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) { if (b[i]) out.push(b[i]); if (a[i]) out.push(a[i]); }
    return out;
}

const characterClips: Clip[] = ENTRIES.map(e => ({
    id: e.id, kind: 'reel', caption: e.reel.caption, audio: 'originální zvuk', likes: e.post.likes * 3, comments: e.post.comments, time: e.post.time
}));
const personaClips: Clip[] = DM_USERS.flatMap(u => u.tiktok.map(t => ({
    id: u.id, kind: t.kind, caption: t.caption, audio: t.audio, likes: t.likes, comments: Math.round(t.likes / 40), time: u.post.time
})));

export const TIKTOK: Clip[] = interleave(characterClips, personaClips);

export const FACEBOOK: Clip[] = interleave(
    ENTRIES.map(e => ({ id: e.id, kind: 'post' as Kind, caption: e.post.caption, audio: '', likes: e.post.likes, comments: e.post.comments, time: e.post.time })),
    DM_USERS.map(u => ({ id: u.id, kind: 'post' as Kind, caption: u.post.caption, audio: '', likes: u.post.likes, comments: u.post.comments, time: u.post.time }))
);

export interface Video { id: string; title: string; views: number; duration: string; time: string; thumb: Kind; }
const duration = (i: number) => `${3 + (i * 7) % 9}:${String((i * 13) % 60).padStart(2, '0')}`;
export const YOUTUBE: Video[] = TIKTOK.map((c, i) => ({
    id: c.id, title: c.caption, views: c.likes * 41, duration: duration(i), time: c.time, thumb: c.kind === 'reel' ? 'story' : c.kind
}));

export const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace('.', ',')} tis.` : String(n));

export const GAMES = [
    { icon: '🧩', name: 'Logické hádanky', genre: 'Logická', rating: 4.6, desc: 'Sto hádanek, které prověří, jak se dá poznat podvod na první pohled.' },
    { icon: '🏎️', name: 'Turbo okruh', genre: 'Závodní', rating: 4.3, desc: 'Závodní hra pro dva hráče na jedné klávesnici, třicet tratí.' },
    { icon: '🧟', name: 'Noc v knihovně', genre: 'Hororová', rating: 4.1, desc: 'Přežij noc ve staré knihovně. Pozor, co ti říkají ostatní.' },
    { icon: '🌾', name: 'Farmář z vesnice', genre: 'Simulace', rating: 4.8, desc: 'Starej se o farmu, pěstuj mrkev a obchoduj se sousedy.' },
    { icon: '⚔️', name: 'Rytíři severu', genre: 'Strategie', rating: 4.4, desc: 'Vybuduj hrad, vycvič vojsko a ubraň království.' },
    { icon: '🚀', name: 'Vesmírný kurýr', genre: 'Akční', rating: 4.2, desc: 'Rozváž balíky mezi planetami a vyhýbej se asteroidům.' },
    { icon: '🎲', name: 'Stolní pohoda', genre: 'Stolní', rating: 4.5, desc: 'Piškvorky, člověče nezlob se a dáma v jednom balíčku.' },
    { icon: '🕵️', name: 'Kdo napsal zprávu?', genre: 'Detektivka', rating: 4.7, desc: 'Vyšetřuj falešné účty a zjisti, kdo se za nimi skrývá.' }
];

export const MUSIC = [
    { title: 'Ranní kafe', artist: 'Lofi Kolektiv', length: 142, hue: 200 },
    { title: 'Okruh za soumraku', artist: 'Turbo Duo', length: 187, hue: 10 },
    { title: 'Balíček na cestě', artist: 'Kurýři', length: 173, hue: 140 },
    { title: 'Vrstva po vrstvě', artist: 'Maker Beat', length: 205, hue: 30 },
    { title: 'Jezero v mlze', artist: 'Klidná voda', length: 231, hue: 190 },
    { title: 'Neonové uličky', artist: 'Street Art Crew', length: 158, hue: 300 },
    { title: 'Procházka lesem', artist: 'Mech a kapradí', length: 196, hue: 120 },
    { title: 'Elektrický sen', artist: 'Robo Orchestr', length: 214, hue: 260 },
    { title: 'Hory ráno', artist: 'Vrcholová trojka', length: 169, hue: 50 },
    { title: 'Noc ve městě', artist: 'Lofi Kolektiv', length: 183, hue: 230 }
];

export interface Photo { id: string; kind: Kind; url: string; }
export const PHOTOS: Photo[] = [...ENTRIES.map(e => e.id), ...DM_USERS.map(u => u.id)].flatMap(id =>
    KINDS.map(kind => ({ id, kind, url: mediaUrl(id, kind) })).filter((p): p is Photo => Boolean(p.url))
);
