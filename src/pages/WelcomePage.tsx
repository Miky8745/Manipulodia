import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { withBase } from '../lib/basePath';

function WelcomePage()
{
    return (
        <div id="app" className="ucitel-bg">
            <div className="ucitel-panel welcome-panel">
                <h1 className="ucitel-title welcome-title">Manipulodia</h1>

                <a className="button welcome-link" href={withBase('/ucitel')}>Pro učitele</a>
                <a className="button welcome-link" href={withBase('/zaci')}>Pro žáky</a>
                <a className="button welcome-link" href={withBase('/verejnost')}>Pro veřejnost</a>
            </div>
        </div>
    );
}

export default WelcomePage;
