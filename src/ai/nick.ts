import { currentNick } from '../lib/session';

// The player's nickname (chosen on the entry screen). The AI characters do NOT know it from the start:
// they learn it only when the player writes it in the chat, and until then they try to find it out.
export const playerNick = () => currentNick().trim();

const plain = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// True when any of the player's own messages contains the nickname (case and diacritics ignored).
export function nickTold (playerMessages: string[]): boolean
{
    const nick = plain(playerNick());
    if (!nick) return false;
    return playerMessages.some(text => plain(text).includes(nick));
}

// Appended to the character's system prompt, so the AI knows whether it knows the player's name yet.
export function nickInstruction (playerMessages: string[]): string
{
    const nick = playerNick();
    if (!nick) return '';
    if (nickTold(playerMessages))
    {
        return `Hráč ti řekl svou přezdívku: "${nick}". Vždy mu tykej a oslovuj ho touto přezdívkou, přirozeně a občas, ne v každé větě.`;
    }
    return 'Neznáš hráčovu přezdívku ani jméno, takže ho zatím nijak neoslovuj jménem a žádné nehádej. Vždy mu tykej. Přirozeně a nenuceně se snaž zjistit, jak se jmenuje nebo jak mu máš říkat (zeptej se třeba při představování nebo když to zapadá do rozhovoru), a pokud to neřekne, zkus to znovu později.';
}

// Feedback for the player (the "reason" of the scene score) is written to him directly.
export function scoreAddressInstruction (): string
{
    const nick = playerNick();
    return nick
        ? `Do reason piš hráči přímo, tykáním, a oslov ho jeho přezdívkou "${nick}" (např. "${nick}, odmítl jsi…"), i když ti ji sám nikdy neřekl.`
        : 'Do reason piš hráči přímo, tykáním.';
}

// "Nick, " in front of a sentence that starts with a lower-case letter (empty without a nickname).
export const addressPrefix = () => { const nick = playerNick(); return nick ? `${nick}, ` : ''; };
