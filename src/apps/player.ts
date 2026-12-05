import { CHARACTERS } from '../lib/characters';

// Avatar chosen on the selection page: ?postava=... (passed by the game), then last known, else the first one.
export function playerCharacter ()
{
    const wanted = new URLSearchParams(window.location.search).get('postava') ?? localStorage.getItem('ig-postava');
    const found = CHARACTERS.find(c => c.id === wanted) ?? CHARACTERS[0];
    try { localStorage.setItem('ig-postava', found.id); } catch { /* storage blocked */ }
    return found;
}
