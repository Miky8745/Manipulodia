import { currentNick, playerGender } from '../lib/session';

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

// Czech grammar: whether the player is a girl or a boy decides the -l / -la, -ý / -á endings when the AI talks to or about them.
export function genderInstruction (): string
{
    const gender = playerGender();
    if (gender === 'f') return 'Hráč hraje za dívku: mluv k ní i o ní vždy v ženském rodě (např. "byla jsi", "jsi zvědavá", "ona řekla", "odmítla jsi").';
    if (gender === 'm') return 'Hráč hraje za kluka: mluv k němu i o něm vždy v mužském rodě (např. "byl jsi", "jsi zvědavý", "on řekl", "odmítl jsi").';
    return '';
}

// Appended to the character's system prompt, so the AI knows whether it knows the player's name yet.
export function nickInstruction (playerMessages: string[]): string
{
    const nick = playerNick();
    const genderLine = genderInstruction();
    if (!nick) return genderLine;
    if (nickTold(playerMessages))
    {
        return [`Hráč ti řekl svou přezdívku: "${nick}". Vždy mu tykej a oslovuj ho touto přezdívkou, přirozeně a občas, ne v každé větě.`, genderLine].filter(Boolean).join(' ');
    }
    return ['Neznáš hráčovu přezdívku ani jméno, takže ho zatím nijak neoslovuj jménem a žádné nehádej. Vždy mu tykej. Přirozeně a nenuceně se snaž zjistit, jak se jmenuje nebo jak mu máš říkat (zeptej se třeba při představování nebo když to zapadá do rozhovoru), a pokud to neřekne, zkus to znovu později.', genderLine].filter(Boolean).join(' ');
}

// Feedback for the player (the "reason" of the scene score) is written to him directly.
export function scoreAddressInstruction (): string
{
    const nick = playerNick();
    const gender = playerGender();
    const ending = gender === 'f' ? 'odmítla jsi' : 'odmítl jsi';
    const base = nick
        ? `Do reason piš hráči přímo, tykáním, a oslov ho jeho přezdívkou "${nick}" (např. "${nick}, ${ending}…"), i když ti ji sám nikdy neřekl.`
        : 'Do reason piš hráči přímo, tykáním.';
    return [base, genderInstruction()].filter(Boolean).join(' ');
}

// "Nick, " in front of a sentence that starts with a lower-case letter (empty without a nickname).
export const addressPrefix = () => { const nick = playerNick(); return nick ? `${nick}, ` : ''; };
