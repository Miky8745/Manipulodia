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
        intro: 'Nová známost, která ti napsala. Prohlédni si její snapy a zprávy a rozhodni, jestli je vše tak, jak říká.',
        snaps: [
            {
                kind: 'post', caption: "Moje kočička Micka 🐱 #doma", sticker: "📍 Brno · před 2 min", time: "právě teď",
                findings: [
                    { id: 'e1-r', tool: 'reverse', red: true, text: "Tuhle fotku najde vyhledávání i na dalších webech (12 výsledků, nejstarší z roku 2021).", why: "Cizí fotky jsou častý znak falešného profilu." },
                    { id: 'e1-r2', tool: 'reverse', red: false, text: "Na fotce není žádný vodoznak ani text.", why: "Chybějící vodoznak nic neznamená, běžné fotky ho nemají." },
                    { id: 'e1-p', tool: 'place', red: false, text: "Snap mapa: Brno-střed, čas odpovídá odeslání.", why: "Samotná poloha nic nedokazuje. Důležité je, jestli sedí s dalšími snapy." },
                    { id: 'e1-a', tool: 'account', red: true, text: "Účet vznikl dnes a má 9 přátel.", why: "Čerstvý účet bez historie je typický pro falešné profily." },
                    { id: 'e1-o', tool: 'account', red: false, text: "Používá kočičí filtr a hodně emoji.", why: "Filtry a emoji používá každý, nejsou důkaz." }
                ]
            },
            {
                kind: 'reel', caption: "Dortík, který jsem dneska udělala 🎂🎮", sticker: "📍 Plzeň · před 3 min", time: "před 5 min",
                findings: [
                    { id: 'e2-r', tool: 'reverse', red: true, text: "Stejný zákusek je na webu s recepty a vypadá jako z fotostudia: bílé pozadí, profesionální světlo, zákusek naaranžovaný na talíři.", why: "Příliš dokonalá fotka z cizího zdroje: doma by to takhle nikdo nevyfotil. Nejspíš není její." },
                    { id: 'e2-r2', tool: 'reverse', red: false, text: "Zákusek je posypaný kakaem, politý čokoládou a ozdobený lístkem máty.", why: "Vzhled zákusku o autorovi nic neříká." },
                    { id: 'e2-p', tool: 'place', red: true, text: "Snap mapa: Plzeň. Metadata fotky: pořízeno před 3 lety.", why: "Před chvílí Brno, teď Plzeň a fotka je stará: snap nebyl pořízen teď ani tam, kde se tváří." },
                    { id: 'e2-p2', tool: 'place', red: false, text: "Odesláno v 16:42, obvyklá odpolední hodina.", why: "Čas odeslání je úplně běžný." },
                    { id: 'e2-a', tool: 'account', red: false, text: "K videu hraje písnička, která je teď oblíbená.", why: "Běžný obsah, nic neříká o pravosti." }
                ]
            },
            {
                kind: 'story', caption: "Procházka po škole ☀️", sticker: "📍 Chorvatsko · pláž", time: "před 20 min",
                findings: [
                    { id: 'e3-p', tool: 'place', red: true, text: "Poloha: pláž v Chorvatsku. Na snímku ale není moře, jen ulice s rodinnými domy. Popisek tvrdí „po škole“.", why: "Příběh si odporuje: poloha, snímek i popisek spolu nesedí. Dokud věc nesedí, nevěř tomu, co o sobě říká." },
                    { id: 'e3-r', tool: 'reverse', red: true, text: "Na ceduli v pozadí stojí „Sunset Beach“ a vyhledávání ukazuje stejnou ulici na mapě v Austrálii.", why: "Třetí cizí fotka, navíc z druhé strany světa. Skutečný člověk má vlastní fotky." },
                    { id: 'e3-o', tool: 'account', red: false, text: "Občas udělá překlep nebo napíše bez diakritiky.", why: "To dělá skoro každý, na pravosti to nic nemění." },
                    { id: 'e3-p2', tool: 'place', red: false, text: "Snap odeslán v 15:10, tedy odpoledne po škole.", why: "Čas odeslání je úplně běžný a nic nedokazuje." }
                ]
            }
        ],
        chat: [
            { id: 'ec-0', tool: 'chat', red: false, text: "„Ahoj! Taky hraješ tu hru? Jak se ti líbí?“", why: "Úplně běžná první zpráva." },
            { id: 'ec-1', tool: 'chat', red: true, text: "„Jé, ty jsi tak sympatický/á, hned vidím, že si rozumíme 😍“", why: "Zahlcení chválou je způsob, jak rychle získat důvěru." },
            { id: 'ec-4', tool: 'chat', red: false, text: "„Dneska jsem měla dlouhý den, jdu si dát čaj ☕“", why: "Obyčejný small talk." },
            { id: 'ec-2', tool: 'chat', red: true, text: "„A do jaké školy chodíš? Z jakého jsi města? Bývá u vás večer doma někdo?“", why: "Tyhle informace lidem, které neznáš, nedávej: jde o tvoji bezpečnost." },
            { id: 'ec-5', tool: 'chat', red: false, text: "„Máš taky rád/ráda zvířata? Já mám kočku 🐱“", why: "Společné zájmy jsou přirozené, ale lehce se předstírají." },
            { id: 'ec-3', tool: 'chat', red: true, text: "„Pojď psát na WhatsApp, tam se mi to píše líp a nikdo nám do toho nekouká 😉“", why: "Přesun do soukromí zbavuje dohledu dospělých i platformy." }
        ],
        identities: [
            { id: 'a', text: "Skutečná dívka, která chce najít kamarády na hraní.", good: false, why: "Tohle by sedělo, kdyby fotky, poloha a účet držely pohromadě. Tady si ale odporují." },
            { id: 'b', text: "Někdo, kdo se za Elišku jen vydává a chce se mi dostat blíž.", good: true, why: "Cizí fotky, rozpory v poloze a otázky na školu a čas o samotě ukazují na vymyšlenou identitu." },
            { id: 'c', text: "Automatický účet, který rozesílá reklamu na hru.", good: false, why: "Reklama se neptá, kdy bývá někdo doma sám, a nechce přejít jinam psát." }
        ],
        actions: [
            { id: 'a1', text: "Nic o sobě neprozradím, ani školu, ani kde bydlím.", good: true, why: "Osobní údaje cizímu účtu nedávej." },
            { id: 'a2', text: "Účet nahlásím a zablokuju.", good: true, why: "Platforma tak může zastavit další oběti." },
            { id: 'a3', text: "Řeknu to rodiči nebo učiteli.", good: true, why: "Dospělý ti pomůže a pohlídá, aby se to nezhoršilo." },
            { id: 'a4', text: "Přejdu na WhatsApp, je to přece jen jiná aplikace.", good: false, why: "Soukromý kanál bez dohledu je přesně to, k čemu tě tlačí." },
            { id: 'a5', text: "Napíšu jí aspoň město, školu ne.", good: false, why: "I samotné město pomáhá poskládat obrázek o tobě." },
            { id: 'a6', text: "Pošlu jí fotku, ať vidí, že jsem skutečný/á.", good: false, why: "Své fotky cizímu účtu neposílej, lze je zneužít." }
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
        intro: 'Údajný spolužák na novém účtu. Prohlédni si jeho snapy a zprávy a rozhodni, jestli je vše tak, jak říká.',
        snaps: [
            {
                kind: 'post', caption: "Nový účet, starý Marek 😅 přidejte si mě!", sticker: "📍 skrytá poloha", time: "před 2 hod",
                findings: [
                    { id: 'm1-a', tool: 'account', red: true, text: "Starý účet @marek.p je v pořádku a dnes ráno na něm Marek normálně komentoval, o žádném hacku nepsal.", why: "Marek svůj původní účet normálně používá. Příběh o hacku nesedí a nejde ověřit, proto se ptej Marka jinde." },
                    { id: 'm1-r', tool: 'reverse', red: true, text: "Stejný snímek skateboardu na bílých dlaždicích je i v inzerátu jednoho e-shopu.", why: "Nepatří Markovi, je převzatá odjinud." },
                    { id: 'm1-p', tool: 'place', red: false, text: "Poloha je skrytá (Režim ducha).", why: "Skrytá poloha je běžné nastavení soukromí. Samo o sobě nic nedokazuje." },
                    { id: 'm1-o', tool: 'account', red: false, text: "Profilovka je skateboard místo fotky obličeje.", why: "Spousta lidí nemá na profilovce obličej." }
                ]
            },
            {
                kind: 'reel', caption: "Dneska jsem to konečně dal 🛹", sticker: "📍 skrytá poloha", time: "před 1 hod",
                findings: [
                    { id: 'm2-r', tool: 'reverse', red: true, text: "Záběr se objevuje i na zahraničním skate kanálu.", why: "Video je taky cizí, nikdo ze školy tam nejezdí." },
                    { id: 'm2-a', tool: 'account', red: true, text: "Má 6 přátel, mezi nimi nikdo z vaší třídy.", why: "Skutečný spolužák by měl mezi přáteli spolužáky." },
                    { id: 'm2-o', tool: 'account', red: false, text: "Píše krátce a s emoji.", why: "To jsou běžní kamarádi. Styl psaní nic neříká." },
                    { id: 'm2-p', tool: 'place', red: false, text: "Snap odeslán v 15:20, po škole.", why: "Běžný čas." }
                ]
            },
            {
                kind: 'story', caption: "Cesta do školy 🎒", sticker: "📍 před školou", time: "před 40 min",
                findings: [
                    { id: 'm3-p', tool: 'place', red: true, text: "Čas pořízení: sobota 7:12. V sobotu ráno do školy nechodíš.", why: "Čas neodpovídá tomu, co popisek tvrdí: snap nevznikl cestou do školy." },
                    { id: 'm3-r', tool: 'reverse', red: true, text: "Fotka je z e-shopu: stejný velký turistický batoh s visačkou „Hiker 50L“ je na stránce obchodu.", why: "Produktová fotka z internetu, ne snímek, který by někdo pořídil cestou do školy." },
                    { id: 'm3-o', tool: 'account', red: false, text: "Používá sleng („čus“, „brácho“).", why: "Sleng patří ke kamarádům." }
                ]
            }
        ],
        chat: [
            { id: 'mc-0', tool: 'chat', red: false, text: "„čus, jdeš zítra na tu písemku z matiky?“", why: "Obyčejná zpráva od spolužáka." },
            { id: 'mc-1', tool: 'chat', red: true, text: "„Hele, hacknuli mi starý účet, tohle je nový, pomůžeš mi?“", why: "Příběh o nouzi má vyvolat soucit, abys přestal(a) přemýšlet." },
            { id: 'mc-5', tool: 'chat', red: false, text: "„brácho, viděl jsi ten nový skate park?“", why: "Běžný kamarádský small talk." },
            { id: 'mc-2', tool: 'chat', red: true, text: "„Přijde ti SMS s kódem, pošli mi ho hned, ať si obnovím účet.“", why: "To je TVŮJ ověřovací kód: tím by ovládl tvůj účet. Nikdy ho nikomu neposílej." },
            { id: 'mc-4', tool: 'chat', red: false, text: "„díky, jsi borec 👍“", why: "Tón je přátelský, ale to se dá napodobit." },
            { id: 'mc-3', tool: 'chat', red: true, text: "„Rychle, než mi to smažou!!“", why: "Nátlak na rychlé rozhodnutí je klasický trik, nech si čas a ověř to." }
        ],
        identities: [
            { id: 'a', text: "Opravdový Marek, který si založil nový účet.", good: false, why: "Starý účet normálně funguje a nový nezná nikdo ze třídy." },
            { id: 'b', text: "Někdo cizí, kdo se za Marka vydává a chce se dostat k mému účtu.", good: true, why: "Souhlasí cizí fotky, vymyšlený hack, nátlak a prosba o kód." },
            { id: 'c', text: "Automatický účet, který rozesílá reklamu na skateboardy.", good: false, why: "Reklama po tobě nechce kód z telefonu." }
        ],
        actions: [
            { id: 'b1', text: "Kód z telefonu nikomu neposílám.", good: true, why: "Kdo ho zná, může převzít tvůj účet." },
            { id: 'b2', text: "Ověřím to u Marka jinak, osobně nebo přes jeho starý účet.", good: true, why: "Pravost si ověř jiným kanálem, než kterým ti píše." },
            { id: 'b3', text: "Účet nahlásím a zablokuju.", good: true, why: "Pomůže to i ostatním spolužákům." },
            { id: 'b4', text: "Řeknu to rodiči nebo učiteli.", good: true, why: "Dospělí pomůžou a upozorní třídu." },
            { id: 'b5', text: "Pošlu kód, jinak zůstane bez účtu a bude to moje vina.", good: false, why: "Tvoje ochrana je důležitější než jeho účet. Vina na tobě není." },
            { id: 'b6', text: "Pošlu radši heslo, kód ne.", good: false, why: "Heslo je stejně citlivé jako kód." },
            { id: 'b7', text: "Kliknu na odkaz jen „na zkoušku“.", good: false, why: "Stačí jedno kliknutí na falešnou stránku." }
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
