import type { ReactNode } from 'react';
import { withBase } from '../lib/basePath';

// Links in the game's messages always use made-up domains ending in .example. They never open the real web:
// a click leads to the in-game browser page (/odkaz) that shows what such a link would have done.
const LINK = /((?:https?:\/\/)?(?:[a-z0-9-]+\.)+example)(\/[^\s]*)?/gi;
const TRAILING = /[.,;:!?)\]]+$/;

export function linkify (text: string, back: string): ReactNode[]
{
    const out: ReactNode[] = [];
    let last = 0;

    for (const match of text.matchAll(LINK))
    {
        const index = match.index ?? 0;
        const shown = match[0].replace(TRAILING, '');
        const domain = match[1].replace(/^https?:\/\//i, '').toLowerCase();
        if (index > last) out.push(text.slice(last, index));
        out.push(<a key={index} className="msg-link" href={withBase(`/odkaz?${new URLSearchParams({ d: domain, zpet: back }).toString()}`)}>{shown}</a>);
        last = index + shown.length;
    }

    if (last < text.length) out.push(text.slice(last));
    return out;
}
