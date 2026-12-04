import credits from './credits.json';
import type { Kind } from './dm';

// Photos are CC0 / public domain from Wikimedia Commons, fetched by scripts/fetch-instagram-photos.mjs.
const media = import.meta.glob('../sprites/instagram/*.jpg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export const KINDS: Kind[] = ['post', 'reel', 'story'];
export const mediaUrl = (id: string, kind: Kind): string | undefined => media[`../sprites/instagram/${id}-${kind}.jpg`];

export function creditFor (id: string, kind: Kind): string
{
    const c = (credits as Record<string, { author: string; license: string } | undefined>)[`${id}-${kind}`];
    return c ? `Foto: ${c.author.length > 40 ? c.author.slice(0, 37) + '…' : c.author} · ${c.license} · Wikimedia Commons` : '';
}

const PALETTES: [string, string][] = [['#7fd8ff', '#2f9bc9'], ['#feda75', '#d62976'], ['#962fbf', '#4f5bd5'], ['#a8e063', '#56ab2f'], ['#f7971e', '#ffd200']];
// Placeholder background while a photo is missing.
export const fallbackGradient = (i: number) => `linear-gradient(160deg, ${PALETTES[i % PALETTES.length][0]}, ${PALETTES[i % PALETTES.length][1]})`;
