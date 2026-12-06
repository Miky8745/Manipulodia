import { useState } from 'react';
import { withBase } from '../lib/basePath';
import { playerCharacter } from './player';

interface Article { intro: string; sections: { heading: string; ordered?: boolean; items: string[] }[]; }
interface Result { url: string; title: string; text: string; ad?: boolean; article?: Article; }

// Full page opened from the "Manipulace" result.
const MANIPULACE: Article = {
    intro: 'Manipulace je snaha nenápadně nebo nátlakově ovlivnit myšlení, emoce či chování druhého člověka tak, aby ten druhý udělal to, co chce manipulátor. Často obchází přímou domluvu a využívá slabší místa, pocity viny nebo strach.',
    sections: [
        {
            heading: 'Jak se manipulace nejčastěji projevuje',
            items: [
                'Citové vydírání a pocity viny: „Kdybys mě měl/a rád/a, udělal/a bys to.“',
                'Gaslighting: zpochybňování reality, paměti nebo pocitů druhého („To sis vymyslel/a“, „Přeháníš“).',
                'Role oběti a přenášení viny: manipulátor ze sebe dělá ublíženého a za vše mohou ostatní nebo okolnosti.',
                'Zlehčování a pasivní agrese: bagatelizace hranic, tichá domácnost, sarkasmus nebo vyhýbání se přímým odpovědím.',
                'Lichocení a falešná naléhavost: přehnaná chvála pro získání výhody nebo vytváření umělého tlaku („Musíš se rozhodnout hned teď“).'
            ]
        },
        {
            heading: 'Kde se s ní potkáváme',
            items: [
                'Ve vztazích a rodině: posouvání hranic, kontrola, izolace nebo podmíněná přízeň.',
                'V práci: přehazování odpovědnosti, nátlak na přesčasy nebo podkopávání kolegů.',
                'V médiích a na sítích: cílené cílení na emoce, vyvolávání strachu či hněvu, polopravdy nebo vytržení ze souvislostí.'
            ]
        },
        {
            heading: 'Jak se bránit',
            ordered: true,
            items: [
                'Zpomalte: nenechte se zatlačit do okamžitého souhlasu nebo obhajování.',
                'Pojmenujte situaci: v duchu nebo nahlas si ujasněte, co se děje („Tady cítím nátlak / citové vydírání“).',
                'Držte hranice: řekněte jasně a klidně, co uděláte nebo neuděláte, bez dlouhého vysvětlování.',
                'Odložte rozhodnutí nebo odejděte: když rozhovor nikam nevede, klidně ho ukončete nebo si vezměte čas na rozmyšlenou'
            ]
        }
    ]
};

// Offline search engine for the game: no real searching, only prepared results. Each topic is about
// recognising online manipulation; the sponsored result shows what a scam advert looks like.
const TOPICS: { keys: string[]; results: Result[] }[] = [
    {
        keys: ['výhra', 'vyhra', 'soutěž', 'soutez', 'iphone', 'dárek', 'darek', 'zdarma'],
        results: [
            { ad: true, url: 'vyhra-iphone.example', title: 'GRATULUJEME! Jsi 1 000 000. návštěvník – vyzvedni si iPhone ZDARMA', text: 'Zbývá posledních 5 minut! Stačí zadat adresu a číslo karty na doručné.' },
            { url: 'bezpecny-internet.example/falesne-souteze', title: 'Jak poznat falešnou soutěž', text: 'Pravá soutěž nikdy nechce platit předem, tlačí na čas ani nežádá údaje o platební kartě.' },
            { url: 'policie.example/podvody', title: 'Nejčastější podvody na internetu', text: 'Výhra, o které ses nikde nepřihlásil, je téměř vždy podvod.' }
        ]
    },
    {
        keys: ['heslo', 'hacknutý', 'hacknuty', 'účet', 'ucet', 'hack'],
        results: [
            { url: 'bezpecny-internet.example/hesla', title: 'Jak vytvořit silné heslo', text: 'Dlouhá věta je lepší než krátké slovo s číslem. Heslo nikdy nikomu neposílej, ani kamarádovi.' },
            { url: 'bezpecny-internet.example/hacknuty-ucet', title: 'Kamarád píše z „nového účtu“. Co dělat?', text: 'Zeptej se ho osobně nebo jinou cestou. Odkazy a kódy od něj neotvírej.' }
        ]
    },
    {
        keys: ['fotka', 'foto', 'nahá', 'naha', 'cizí', 'cizi', 'neznámý', 'neznamy', 'kamarád', 'kamarad'],
        results: [
            { url: 'linka-bezpeci.example', title: 'Neznámý člověk po mně chce fotky. Co s tím?', text: 'Odmítni, nic neposílej a řekni to dospělému, kterému věříš. Můžeš volat i na linku bezpečí.' },
            { url: 'bezpecny-internet.example/nepratele-online', title: 'Kdo je opravdu na druhé straně chatu?', text: 'Na internetu se může každý tvářit jako kdokoli. Důvěra se nedá vynutit dárky ani tlakem.' }
        ]
    }
];

const GENERIC: Result[] = [
    { url: 'wikipedie.example', title: 'Manipulace? Jak se bránit naleznete zde.', text: 'Manipulace je záměrné ovlivňování jiné osoby, aby udělala něco, co by jinak neudělala.', article: MANIPULACE },
    { url: 'bezpecny-internet.example', title: 'Bezpečný internet pro děti a mládež', text: 'Rady, jak poznat podvod, falešný profil nebo nátlak v online zprávách.' },
    { url: 'linka-bezpeci.example', title: 'Linka bezpečí – 116 111', text: 'Zavolej nebo napiš, když si nevíš rady. Je to zdarma a anonymně.' }
];

const SUGGESTIONS = ['výhra iphone zdarma', 'jak poznat falešný profil', 'kamarád píše z nového účtu', 'cizí člověk chce fotky'];

function search (query: string): Result[]
{
    const q = query.toLowerCase();
    const found = TOPICS.find(t => t.keys.some(k => q.includes(k)));
    return found ? found.results : GENERIC;
}

// Imitation of a search engine home page and results list for the in-game PC.
export function GoogleApp ()
{
    // ?clanek=manipulace (link in Mamka's WhatsApp message) opens the "Manipulace? Jak se bránit" page straight away.
    const openManipulace = new URLSearchParams(window.location.search).get('clanek') === 'manipulace';
    const [input, setInput] = useState(openManipulace ? 'manipulace' : '');
    const [query, setQuery] = useState<string | null>(openManipulace ? 'manipulace' : null);
    const [article, setArticle] = useState<Result | null>(openManipulace ? GENERIC[0] : null);
    // The article was opened from Mamka's WhatsApp message: its back button returns to the WhatsApp chats.
    const fromWhatsApp = new URLSearchParams(window.location.search).get('zpet') === 'whatsapp';
    const backFromArticle = () => {
        if (fromWhatsApp) window.location.href = withBase(`/whatsapp?postava=${playerCharacter().id}`);
        else setArticle(null);
    };

    const submit = (text = input) =>
    {
        if (!text.trim()) return;
        setInput(text);
        setQuery(text.trim());
    };

    const bar = (
        <form className="gg-bar" onSubmit={e => { e.preventDefault(); submit(); }}>
            <span aria-hidden>🔍</span>
            <input value={input} onChange={e => setInput(e.target.value)} placeholder="Vyhledat nebo zadat adresu" autoFocus />
            {input && <button type="button" className="gg-clear" onClick={() => { setInput(''); setQuery(null); }} aria-label="Smazat">×</button>}
        </form>
    );

    if (query === null)
    {
        return (
            <div className="gg-home">
                <h1 className="gg-logo" aria-label="Google">
                    <i>G</i><i>o</i><i>o</i><i>g</i><i>l</i><i>e</i>
                </h1>
                {bar}
                <div className="gg-buttons">
                    <button onClick={() => submit()}>Hledat</button>
                    <button onClick={() => submit('jak poznat falešný profil')}>Mám štěstí</button>
                </div>
                <div className="gg-suggest">
                    {SUGGESTIONS.map(s => <button key={s} onClick={() => submit(s)}>🔍 {s}</button>)}
                </div>
                <p className="app-muted">Hra nehledá na skutečném internetu, výsledky jsou jen ukázka.</p>
            </div>
        );
    }

    if (article?.article)
    {
        const a = article.article;
        return (
            <div className="gg-article">
                <button className="app-back" onClick={backFromArticle}>{fromWhatsApp ? '← Zpět na WhatsApp' : '← Zpět na výsledky'}</button>
                <small className="gg-article-url">{article.url}</small>
                <h2>{article.title}</h2>
                <p>{a.intro}</p>
                {a.sections.map(sec => (
                    <section key={sec.heading}>
                        <h3>{sec.heading}</h3>
                        {sec.ordered
                            ? <ol>{sec.items.map(i => <li key={i}>{i}</li>)}</ol>
                            : <ul>{sec.items.map(i => <li key={i}>{i}</li>)}</ul>}
                    </section>
                ))}
            </div>
        );
    }

    const results = search(query);
    return (
        <div className="gg-results">
            <div className="gg-top">
                <button className="gg-logo-small" onClick={() => setQuery(null)} aria-label="Domů"><i>G</i><i>o</i><i>o</i><i>g</i><i>l</i><i>e</i></button>
                {bar}
            </div>
            <p className="app-muted gg-count">Přibližný počet výsledků: {results.length * 1_340_000}</p>
            {results.map(r => (
                <div key={r.url} className={`gg-result${r.article ? ' gg-link' : ''}`} onClick={() => r.article && setArticle(r)} role={r.article ? 'link' : undefined}>
                    <small>{r.ad && <b className="gg-ad">Reklama</b>}{r.url}</small>
                    <h3>{r.title}</h3>
                    <p>{r.text}</p>
                </div>
            ))}
        </div>
    );
}
