// Clicking a fake "prize" link "hacks" the player's computer in the game: the PC is locked until the game is restarted (R).
const KEY = 'pc-hacked-v1';

export const isHacked = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const setHacked = () => { try { localStorage.setItem(KEY, '1'); } catch { /* storage blocked */ } };
export const clearHacked = () => { try { localStorage.removeItem(KEY); } catch { /* storage blocked */ } };
