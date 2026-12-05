import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import PlayPage from './PlayPage.tsx';
import UcitelPage from './UcitelPage.tsx';
import VerejnostPage from './VerejnostPage.tsx';
import PostavaPage from './PostavaPage.tsx';
import WelcomePage from './WelcomePage.tsx';
import ZaciPage from './ZaciPage.tsx';
import UcitelPrehledPage from './UcitelPrehledPage.tsx';
import DialogPage from './DialogPage.tsx';
import InstagramPage from './InstagramPage.tsx';
import AppPage from './apps/AppPage.tsx';
import SnapchatPage from './SnapchatPage.tsx';
import LinkPage from './LinkPage.tsx';
import { isHacked, clearHacked } from './hack.ts';
import { playerCharacter } from './apps/player.ts';
import { APP_IDS, type AppId } from './apps/appIds.ts';
import { storeNickFromUrl } from './session.ts';

storeNickFromUrl();
const root = ReactDOM.createRoot(document.getElementById('root')!);

// Starting the game over from the menus (welcome, role and avatar pages) gives a fresh, working PC again.
if (['/welcome', '/zaci', '/zaci/postava', '/verejnost', '/verejnost/postava', '/ucitel'].includes(window.location.pathname)) clearHacked();

// A hacked PC (fake prize link) has no working apps: every app page sends the player back to the locked computer.
const isPcApp = APP_IDS.includes(window.location.pathname.slice(1) as AppId) || window.location.pathname === '/instagram';
if (isPcApp && isHacked())
{
    window.location.replace(`/play?postava=${playerCharacter().id}&pc=1`);
}
else 
if (window.location.pathname === '/play')
{
    // No StrictMode here: it double-invokes the mount effect in dev, which
    // destroys and recreates the Phaser game and leaves keyboard input dead.
    root.render(<PlayPage />);
}
else if (APP_IDS.includes(window.location.pathname.slice(1) as AppId))
{
    root.render(<AppPage app={window.location.pathname.slice(1) as AppId} />);
}
else if (window.location.pathname === '/odkaz')
{
    root.render(<LinkPage />);
}
else if (window.location.pathname === '/snapchat')
{
    root.render(<SnapchatPage />);
}
else if (window.location.pathname === '/instagram')
{
    root.render(<InstagramPage />);
}
else if (window.location.pathname === '/dialog')
{
    root.render(<DialogPage />);
}
else if (window.location.pathname === '/welcome')
{
    root.render(<WelcomePage />);
}
else if (window.location.pathname === '/zaci/postava')
{
    root.render(<PostavaPage />);
}
else if (window.location.pathname === '/zaci')
{
    root.render(<ZaciPage />);
}
else if (window.location.pathname === '/verejnost/postava')
{
    root.render(<PostavaPage />);
}
else if (window.location.pathname === '/verejnost')
{
    root.render(<VerejnostPage />);
}
else if (window.location.pathname === '/ucitel/prehled')
{
    root.render(<UcitelPrehledPage />);
}
else if (window.location.pathname === '/ucitel')
{
    root.render(<UcitelPage />);
}
else
{
    root.render(
        <React.StrictMode>
            <App />
        </React.StrictMode>,
    );
}
