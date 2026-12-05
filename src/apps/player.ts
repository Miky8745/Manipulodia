import { CHARACTERS } from '../lib/characters';
import { playerGender } from '../lib/session';

// Avatar chosen on the selection page: ?postava=... (passed by the game), then last known, else the first one.
export function playerCharacter ()
{
    const wanted = new URLSearchParams(window.location.search).get('postava') ?? localStorage.getItem('ig-postava');
    const found = CHARACTERS.find(c => c.id === wanted) ?? CHARACTERS[0];
    try { localStorage.setItem('ig-postava', found.id); } catch { /* storage blocked */ }
    // The gender the player picked (girl / boy) wins over the one of the avatar, so every AI chat uses the right endings.
    return { ...found, gender: playerGender() ?? found.gender };
}
