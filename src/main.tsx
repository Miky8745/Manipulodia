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
import SmsPage from './SmsPage.tsx';

const root = ReactDOM.createRoot(document.getElementById('root')!);

if (window.location.pathname === '/play')
{
    // No StrictMode here: it double-invokes the mount effect in dev, which
    // destroys and recreates the Phaser game and leaves keyboard input dead.
    root.render(<PlayPage />);
}
else if (window.location.pathname === '/sms')
{
    root.render(<SmsPage />);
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
