// Class ("třída") codes: the teacher side creates a fresh one for every new game, students join with it
// (typed in or scanned from the QR code, which encodes a /zaci link carrying ?trida=CODE).
import qrcode from 'qrcode-generator';
import { withBase } from './basePath';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
export const TRIDA_KEY = 'manipulodia-trida';
export const PLAYER_ID_KEY = 'manipulodia-player-id';

export function generateTridaId (length = 6): string
{
    const bytes = crypto.getRandomValues(new Uint8Array(length));
    return Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join('');
}

export function normalizeTrida (value: string): string
{
    return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

// In dev, the teacher's own browser is often at localhost even though the
// server also listens on the LAN (vite config sets host: true) - a QR code
// pointing at localhost is useless to a phone scanning it, so prefer the
// LAN address vite/config.dev.mjs computed. Outside dev (GitHub Pages,
// Render, ...) window.location.origin is already the real public URL.
function joinOrigin (): string
{
    const { hostname, origin } = window.location;
    const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
    if (import.meta.env.DEV && isLocal && import.meta.env.VITE_LAN_ORIGIN) return import.meta.env.VITE_LAN_ORIGIN;
    return origin;
}

export function joinUrl (trida: string): string
{
    return `${joinOrigin()}${withBase('/zaci')}?trida=${encodeURIComponent(trida)}`;
}

export function qrDataUrl (text: string): string
{
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    return qr.createDataURL(8, 4);
}

// Accepts either a bare code or a full join link (what the QR code contains).
export function tridaFromScanned (raw: string): string
{
    try
    {
        const fromUrl = new URL(raw).searchParams.get('trida');
        if (fromUrl) return normalizeTrida(fromUrl);
    }
    catch { /* not a URL: treat as a bare code */ }
    return normalizeTrida(raw);
}
