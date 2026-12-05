import { useState } from 'react';

interface Result { url: string; title: string; text: string; ad?: boolean; }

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
    { url: 'wikipedie.example', title: 'Manipulace – Wikipedie', text: 'Manipulace je záměrné ovlivňování jiné osoby, aby udělala něco, co by jinak neudělala.' },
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
    const [input, setInput] = useState('');
    const [query, setQuery] = useState<string | null>(null);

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

    const results = search(query);
    return (
        <div className="gg-results">
            <div className="gg-top">
                <button className="gg-logo-small" onClick={() => setQuery(null)} aria-label="Domů"><i>G</i><i>o</i><i>o</i><i>g</i><i>l</i><i>e</i></button>
                {bar}
            </div>
            <p className="app-muted gg-count">Přibližný počet výsledků: {results.length * 1_340_000}</p>
            {results.map(r => (
                <div key={r.url} className="gg-result">
                    <small>{r.ad && <b className="gg-ad">Reklama</b>}{r.url}</small>
                    <h3>{r.title}</h3>
                    <p>{r.text}</p>
                </div>
            ))}
        </div>
    );
}
