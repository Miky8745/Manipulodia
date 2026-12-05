import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import { withBase } from '../../lib/basePath';

// Top-left "back" button of the entry pages. By default it returns to the welcome page; the character picker
// passes the nickname page it was reached from.
export function WelcomeBackButton ({ to = '/welcome' }: { to?: string })
{
    return <a className="welcome-back-button" href={withBase(to)}>← Zpět</a>;
}
