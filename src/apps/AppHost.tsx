import { useEffect, useState } from 'react';
import { EventBus } from '../game/EventBus';
import { useDmThreads } from '../instagram/dm';
import { playerCharacter } from './player';
import { TikTokApp } from './TikTokApp';
import { YouTubeApp } from './YouTubeApp';
import { FacebookApp } from './FacebookApp';
import { WhatsAppApp } from './WhatsAppApp';
import { GamesApp } from './GamesApp';
import { MusicApp } from './MusicApp';
import { PhotosApp } from './PhotosApp';
import './apps.css';

export type AppId = 'tiktok' | 'youtube' | 'facebook' | 'whatsapp' | 'games' | 'music' | 'photos';
const TITLES: Record<AppId, string> = { tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook', whatsapp: 'WhatsApp', games: 'Hry', music: 'Hudba', photos: 'Fotky' };

// Window for the apps of the in-game PC (internet environment). Opened by tiles via the "app-open" event.
// The WhatsApp hook lives here so a reply keeps arriving even when the window is closed meanwhile.
export function AppHost ()
{
    const [app, setApp] = useState<AppId | null>(null);
    const [player] = useState(playerCharacter);
    const wa = useDmThreads(player.gender, 'wa');
    const { incomingSms, clearIncomingSms } = wa;

    useEffect(() => {
        const onOpen = (id: AppId) => setApp(id);
        const onOther = () => setApp(null);
        const onOnlineState = (inOnlineWorld: boolean) => { if (!inOnlineWorld) setApp(null); };

        EventBus.on('app-open', onOpen);
        EventBus.on('sms-open', onOther);
        EventBus.on('online-world-state', onOnlineState);
        return () => {
            EventBus.off('app-open', onOpen);
            EventBus.off('sms-open', onOther);
            EventBus.off('online-world-state', onOnlineState);
        };
    }, []);

    // The AI texted the player from WhatsApp: toast, and let the scene refresh the Chat tile badge.
    useEffect(() => {
        if (!incomingSms) return;
        EventBus.emit('sms-received');
        const timer = window.setTimeout(clearIncomingSms, 5000);
        return () => window.clearTimeout(timer);
    }, [incomingSms, clearIncomingSms]);

    const close = () => { setApp(null); EventBus.emit('app-closed'); };

    return (
        <>
            {incomingSms && <div className="app-toast" onClick={clearIncomingSms}>💬 Nová SMS od {incomingSms}</div>}
            {app && (
                <div className={`app-window app-${app}`} role="dialog" aria-label={TITLES[app]}>
                    <header className="app-header">
                        <b>{TITLES[app]}</b>
                        <button onClick={close} aria-label="Zavřít">✕</button>
                    </header>
                    <div className="app-body">
                        {app === 'tiktok' && <TikTokApp />}
                        {app === 'youtube' && <YouTubeApp />}
                        {app === 'facebook' && <FacebookApp />}
                        {app === 'whatsapp' && <WhatsAppApp dm={wa} />}
                        {app === 'games' && <GamesApp />}
                        {app === 'music' && <MusicApp />}
                        {app === 'photos' && <PhotosApp />}
                    </div>
                </div>
            )}
        </>
    );
}
