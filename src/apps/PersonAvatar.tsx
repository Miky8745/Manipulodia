import { CHARACTERS } from '../lib/characters';
import { DM_USERS } from '../instagram/dm';

// Sprite frame 0 for the game's own avatars; a coloured initials badge for the new accounts.
export function PersonAvatar ({ id, size }: { id: string; size: number })
{
    const character = CHARACTERS.find(c => c.id === id);
    if (character)
    {
        return <div className="app-avatar" style={{ width: size, height: size, backgroundImage: `url(${character.sheetUrl})`, backgroundSize: '400% 400%', backgroundRepeat: 'no-repeat', imageRendering: 'pixelated' }} />;
    }

    const user = DM_USERS.find(u => u.id === id);
    const name = user?.name ?? id;
    const initials = name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
    const [a, b] = user?.colors ?? ['#9a9aa1', '#6d6d72'];
    return <div className="app-avatar app-avatar-initials" style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, ${a}, ${b})` }}>{initials}</div>;
}
