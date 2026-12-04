import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import PlayPage from './PlayPage.tsx';
import UcitelPage from './UcitelPage.tsx';
import VerejnostPage from './VerejnostPage.tsx';
import PostavaPage from './PostavaPage.tsx';
import WelcomePage from './WelcomePage.tsx';
import ComputerHousePage from './ComputerHousePage.tsx';
import UcitelPrehledPage from './UcitelPrehledPage.tsx';

const root = ReactDOM.createRoot(document.getElementById('root')!);

if (window.location.pathname === '/play')
{
    // No StrictMode here: it double-invokes the mount effect in dev, which
    // destroys and recreates the Phaser game and leaves keyboard input dead.
    root.render(<PlayPage />);
}
else if (window.location.pathname === '/computerhouse')
{
    root.render(<ComputerHousePage />);
}
else if (window.location.pathname === '/welcome')
{
    root.render(<WelcomePage />);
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
