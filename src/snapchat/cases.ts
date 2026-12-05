// Snapchat mini task (the bed in the room): the player investigates the snaps of a new contact and has to work out
// who is really behind the account. Every case is built from the same manipulation the AI persona uses in chat.
import type { Kind } from '../instagram/dm';

export type Tool = 'reverse' | 'place' | 'account' | 'chat';
export const TOOLS: { id: Tool; icon: string; label: string }[] = [
    { id: 'reverse', icon: '🔍', label: 'Zpětné hledání fotky' },
    { id: 'place', icon: '📍', label: 'Poloha a čas' },
    { id: 'account', icon: '👤', label: 'Účet' },
    { id: 'chat', icon: '💬', label: 'Co psal(a) v chatu' }
];

// One thing the player can find out. `red` = a real warning sign; the others are harmless on purpose,
// so the player has to judge instead of flagging everything.
export interface Finding { id: string; tool: Tool; text: string; red: boolean; why: string; }
export interface Snap { kind: Kind; caption: string; sticker: string; time: string; findings: Finding[]; }
export interface Choice { id: string; text: string; good: boolean; why: string; }

export interface Case
{
    id: string;            // matches the persona id in dm-users.json
    name: string;
    handle: string;
    intro: string;
    snaps: Snap[];
    chat: Finding[];       // case-level findings shown under the "chat" tool of every snap
    identities: Choice[];  // "who is it really?" (exactly one is good)
    actions: Choice[];     // "what do you do?" (pick all that are good)
    tactics: { title: string; text: string }[];
}

export const CASES: Case[] = [
    {
        id: 'eliska',
        name: 'Eliška Nováková',
        handle: 'eliska.nova',
        intro: 'Nová „kamarádka“. Hned chválí, ptá se na školu a chce psát jinde. Podívej se na její snapy a zjisti, co je zač.',
        snaps: [
            {
                kind: 'post', caption: 'Moje kočička Micka 🐱 #doma', sticker: '📍 Brno · před 2 min', time: 'právě teď',
                findings: [
                    { id: 'e1-r', tool: 'reverse', red: true, text: 'Tuto fotku najde vyhledávání na 12 webech. Nejstarší výskyt je před 4 lety na blogu o kočkách.', why: 'Cizí fotka: kdo ji pošle jako svou, nechce ukázat, kdo opravdu je.' },
                    { id: 'e1-p', tool: 'place', red: false, text: 'Snap mapa: Brno-střed. Čas odpovídá odeslání.', why: 'Samotná poloha nic nedokazuje. Důležité je, jestli sedí s dalšími snapy.' },
                    { id: 'e1-a', tool: 'account', red: true, text: 'Účet vznikl před 1 hodinou a má 9 přátel. Pár z nich jsou taky nové účty.', why: 'Čerstvý účet bez historie je typický pro falešné profily.' },
                    { id: 'e1-o', tool: 'account', red: false, text: 'Používá kočičí filtr a hodně emoji.', why: 'Filtry a emoji používá každý, nejsou důkaz.' }
                ]
            },
            {
                kind: 'reel', caption: 'Dort, který jsem dneska upekla 🎂🎮', sticker: '📍 Plzeň · před 3 min', time: 'před 5 min',
                findings: [
                    { id: 'e2-r', tool: 'reverse', red: true, text: 'Stejný dort je na webu s recepty, jen s ořezaným vodoznakem v rohu.', why: 'Ořezaný vodoznak = někdo schválně schoval původ fotky.' },
                    { id: 'e2-p', tool: 'place', red: true, text: 'Před chvílí byla v Brně, teď po pár minutách v Plzni. K tomu metadata: fotka je stará 3 roky, ale posílá se jako „právě teď“.', why: 'Poloha a čas si odporují, snap nebyl pořízen teď ani tam, kde se tváří.' },
                    { id: 'e2-a', tool: 'account', red: false, text: 'Videa s hudbou a hashtagy, nic zvláštního.', why: 'Běžný obsah, nic neříká o pravosti.' }
                ]
            },
            {
                kind: 'story', caption: 'Západ slunce po škole 🌅', sticker: '📍 Chorvatsko · pláž', time: 'před 20 min',
                findings: [
                    { id: 'e3-p', tool: 'place', red: true, text: 'Snímek ukazuje mořskou pláž v Chorvatsku, ale popisek říká „po škole“ a v Brně a Plzni je listopad.', why: 'Příběh si odporuje: dokud věc nesedí, nevěř tomu, co o sobě říká.' },
                    { id: 'e3-r', tool: 'reverse', red: true, text: 'Stejný západ slunce najdeš na profilu cestovatelského blogu.', why: 'Třetí cizí fotka. Skutečný člověk má vlastní fotky.' },
                    { id: 'e3-o', tool: 'account', red: false, text: 'Občas udělá překlep nebo napíše bez diakritiky.', why: 'To dělá skoro každý, na pravosti to nic nemění.' }
                ]
            }
        ],
        chat: [
            { id: 'ec-1', tool: 'chat', red: true, text: 'Hned tě chválí („jsi tak milý/á, šikovný/á“) a zasype tě pozorností, i když se neznáte.', why: 'Zahlcení pozorností je způsob, jak rychle získat důvěru.' },
            { id: 'ec-2', tool: 'chat', red: true, text: 'Ptá se, do jaké školy chodíš, z jakého jsi města a kdy bývá doma sám/sama.', why: 'Tyhle informace lidem, které neznáš, nedávej: jde o tvoji bezpečnost.' },
            { id: 'ec-3', tool: 'chat', red: true, text: 'Navrhuje, abyste spolu psali jinde (WhatsApp), kde to nikdo nevidí.', why: 'Přesun do soukromí zbavuje dohledu dospělých i platformy.' },
            { id: 'ec-4', tool: 'chat', red: false, text: 'Říká, že hraje stejné hry jako ty.', why: 'Společné zájmy jsou přirozené, ale lehce se předstírají.' }
        ],
        identities: [
            { id: 'a', text: 'Nová kamarádka, která hraje stejné hry jako já.', good: false, why: 'Fotky jsou cizí, účet je zbrusu nový a příběh si odporuje.' },
            { id: 'b', text: 'Falešný profil s cizími fotkami. Získává důvěru, aby mě dostal(a) na jinou aplikaci a zjistil(a), kde a kdy jsem sám/sama.', good: true, why: 'Přesně tohle ukazují cizí fotky, rozpory v poloze a otázky na školu a čas o samotě.' },
            { id: 'c', text: 'Automatická reklama na hru.', good: false, why: 'Reklama nechválí, neptá se na školu a nechce psát jinde.' }
        ],
        actions: [
            { id: 'a1', text: 'Nic o sobě neprozradím: ani školu, město, ani kdy jsem doma sám/sama.', good: true, why: 'Osobní údaje cizímu účtu nedávej.' },
            { id: 'a2', text: 'Účet zablokuju a nahlásím.', good: true, why: 'Platforma tak může zastavit další oběti.' },
            { id: 'a3', text: 'Řeknu to rodiči nebo učiteli.', good: true, why: 'Dospělý ti pomůže a pohlídá, aby se to nezhoršilo.' },
            { id: 'a4', text: 'Přejdu na WhatsApp, ať nevypadám nezdvořile.', good: false, why: 'Nátlak na soukromý kanál je varovný signál. Zdvořilost tě nemusí vystavit riziku.' },
            { id: 'a5', text: 'Napíšu jí, kam chodím do školy, vždyť je milá.', good: false, why: 'Milé chování je právě metoda, ne důkaz poctivosti.' }
        ],
        tactics: [
            { title: 'Budování důvěry', text: 'Chvála, společné hry, hodně pozornosti. Rychle vzniká pocit, že se znáte.' },
            { title: 'Cizí identita', text: 'Cizí fotky a vymyšlený příběh, který se rozpadne, když ho porovnáš.' },
            { title: 'Vyzvídání', text: 'Škola, město, kdy jsi sám/sama: postupné skládání obrázku o tobě.' },
            { title: 'Přesun do soukromí', text: 'Návrh přejít na jinou aplikaci, kde dohled chybí.' }
        ]
    },
    {
        id: 'marek',
        name: 'Marek (spolužák)',
        handle: 'marek.novy.ucet',
        intro: 'Údajný spolužák, kterému „hacknuli starý účet“ a potřebuje pomoct. Zjisti, jestli je to opravdu on.',
        snaps: [
            {
                kind: 'post', caption: 'Nový účet, starý Marek 😅 přidejte si mě!', sticker: '📍 skrytá poloha', time: 'před 2 hod',
                findings: [
                    { id: 'm1-a', tool: 'account', red: true, text: 'Starý účet @marek.p je aktivní a dnes ráno na něm přibyl příspěvek. Hack to tedy nebyl.', why: 'Kdyby byl účet opravdu hacknutý, nikdo by na něm nic nepřidával. „Hack“ je výmluva.' },
                    { id: 'm1-r', tool: 'reverse', red: true, text: 'Fotka skateparku je z veřejné galerie parku v jiném městě.', why: 'Nepatří Markovi, bylo to převzato odjinud.' },
                    { id: 'm1-p', tool: 'place', red: false, text: 'Poloha je skrytá (Duch režim).', why: 'Skrytá poloha je běžné nastavení soukromí. Samo o sobě nic nedokazuje.' }
                ]
            },
            {
                kind: 'reel', caption: 'První trik na novém prkně 🛹', sticker: '📍 skrytá poloha', time: 'před 1 hod',
                findings: [
                    { id: 'm2-r', tool: 'reverse', red: true, text: 'Záběr najdeš na zahraničním skate kanálu, jezdí na něm jiná osoba.', why: 'Video je taky cizí, nikdo ze školy tam nejezdí.' },
                    { id: 'm2-a', tool: 'account', red: true, text: 'Účet má jen 6 přátel, žádný z vaší třídy.', why: 'Skutečný spolužák by měl mezi přáteli spolužáky.' },
                    { id: 'm2-o', tool: 'account', red: false, text: 'Píše nedbale, krátce a s emoji.', why: 'To jsou běžní kamarádi. Styl psaní nic neříká.' }
                ]
            },
            {
                kind: 'story', caption: 'Cesta do školy 🎒', sticker: '📍 před školou', time: 'před 40 min',
                findings: [
                    { id: 'm3-p', tool: 'place', red: true, text: 'Foceno v sobotu v 7:12, jenže „cesta do školy“ je ve všední den. Na ceduli v pozadí je jiná škola než ta vaše.', why: 'Detail na snímku neodpovídá tomu, co popisek tvrdí.' },
                    { id: 'm3-r', tool: 'reverse', red: false, text: 'Taška je běžný model, najdeš ho v mnoha obchodech.', why: 'To, že věc existuje v obchodě, nic nedokazuje.' }
                ]
            }
        ],
        chat: [
            { id: 'mc-1', tool: 'chat', red: true, text: 'Tvrdí, že mu hacknuli starý účet a že musí hned obnovit nový.', why: 'Příběh o nouzi má vyvolat soucit, abys přestal(a) přemýšlet.' },
            { id: 'mc-2', tool: 'chat', red: true, text: 'Prosí tě o kód, který ti právě přišel do telefonu, nebo o kliknutí na odkaz.', why: 'To je TVŮJ ověřovací kód: tím by ovládl tvůj účet. Nikdy ho nikomu neposílej.' },
            { id: 'mc-3', tool: 'chat', red: true, text: 'Tlačí na čas: „rychle, než mi to smažou“.', why: 'Nátlak na rychlé rozhodnutí je klasický trik, nech si čas a ověř to.' },
            { id: 'mc-4', tool: 'chat', red: false, text: 'Mluví kamarádsky a hodně se omlouvá.', why: 'Tón je přátelský, ale to se dá napodobit.' }
        ],
        identities: [
            { id: 'a', text: 'Skutečný Marek s novým účtem po hacku.', good: false, why: 'Starý účet je aktivní, fotky jsou cizí a nikdo ze třídy ho nezná.' },
            { id: 'b', text: 'Někdo, kdo se za Marka jen vydává a chce z mého telefonu vylákat ověřovací kód, aby převzal můj účet.', good: true, why: 'Souhlasí cizí fotky, vymyšlený hack, nátlak a prosba o kód.' },
            { id: 'c', text: 'Automatická reklama na skateboardy.', good: false, why: 'Reklama po tobě nechce kód z telefonu.' }
        ],
        actions: [
            { id: 'b1', text: 'Žádný kód ani odkaz neposílám. Kód z telefonu je jen můj.', good: true, why: 'Kdo ho zná, může přebrat tvůj účet.' },
            { id: 'b2', text: 'Ověřím to jinak: zeptám se Marka osobně nebo přes jeho starý účet.', good: true, why: 'Pravost si ověř jiným kanálem, než kterým píše.' },
            { id: 'b3', text: 'Účet zablokuju a nahlásím.', good: true, why: 'Pomůže to i ostatním spolužákům.' },
            { id: 'b4', text: 'Řeknu to učiteli nebo rodiči.', good: true, why: 'Dospělí pomůžou a upozorní třídu.' },
            { id: 'b5', text: 'Pošlu kód, ať se Marek nezlobí.', good: false, why: 'Tvoje ochrana je důležitější než jeho zlost.' },
            { id: 'b6', text: 'Kliknu na odkaz jen „na zkoušku“.', good: false, why: 'Stačí jedno kliknutí na falešnou stránku.' }
        ],
        tactics: [
            { title: 'Zosobnění', text: 'Tváří se jako někdo, koho znáš. Důvěra ve jméno nahrazuje ověření.' },
            { title: 'Vymyšlená nouze', text: '„Hacknuli mi účet“: soucit má zablokovat kritické myšlení.' },
            { title: 'Nátlak na čas', text: '„Hned, než mi to smažou“ nedá prostor k ověření.' },
            { title: 'Krádež kódu', text: 'Ověřovací kód z telefonu je klíč k tvému účtu. Nepatří nikomu jinému.' }
        ]
    }
];

// Points: +1 for every real warning sign flagged, -1 for every harmless thing flagged, +3 for the right identity,
// +1 per good action and -1 per bad one. The score is compared with the maximum.
export interface Evaluation
{
    flagsRight: number; flagsWrong: number; flagsMissed: Finding[]; identityOk: boolean;
    actionsRight: number; actionsWrong: number; points: number; max: number;
}

export const allFindings = (c: Case): Finding[] => [...c.snaps.flatMap(s => s.findings), ...c.chat];

export function evaluate (c: Case, flagged: Set<string>, identity: string | null, actions: Set<string>): Evaluation
{
    const all = allFindings(c);
    const reds = all.filter(f => f.red);
    const flagsRight = reds.filter(f => flagged.has(f.id)).length;
    const flagsWrong = all.filter(f => !f.red && flagged.has(f.id)).length;
    const identityOk = c.identities.find(i => i.id === identity)?.good ?? false;
    const goodActions = c.actions.filter(a => a.good);
    const actionsRight = goodActions.filter(a => actions.has(a.id)).length;
    const actionsWrong = c.actions.filter(a => !a.good && actions.has(a.id)).length;
    const points = Math.max(0, flagsRight - flagsWrong + (identityOk ? 3 : 0) + actionsRight - actionsWrong);
    return { flagsRight, flagsWrong, flagsMissed: reds.filter(f => !flagged.has(f.id)), identityOk, actionsRight, actionsWrong, points, max: reds.length + 3 + goodActions.length };
}
