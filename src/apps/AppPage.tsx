import { useState } from 'react';
import { useDmThreads } from '../instagram/dm';
import { playerCharacter } from './player';
import { NotificationBar } from '../notify/NotificationBar';
import { ContactScoreToast } from '../components/ContactScoreToast';
import { useIncomingMessages } from '../notify/useIncomingMessages';
import { TikTokApp } from './TikTokApp';
import { YouTubeApp } from './YouTubeApp';
import { FacebookApp } from './FacebookApp';
import { WhatsAppApp } from './WhatsAppApp';
import { GamesApp } from './GamesApp';
import { MusicApp } from './MusicApp';
import { PhotosApp } from './PhotosApp';
import { SmsApp } from './SmsApp';
import { GoogleApp } from './GoogleApp';
import type { AppId } from './appIds';
import { withBase } from '../lib/basePath';
import { useLockScroll } from '../lib/useLockScroll';
import { useAutoCloseOnlineQuest } from './useAutoCloseOnlineQuest';
import './apps.css';

const TITLES: Record<AppId, string> = { tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook', whatsapp: 'WhatsApp', games: 'Hry', music: 'Hudba', photos: 'Fotky', sms: 'Zprávy (SMS)', google: 'Google' };

// WhatsApp is the only app with its own chat history: it is mounted separately so its messages never mix with Instagram's.
function WhatsAppPage ({ gender, initialId }: { gender: 'm' | 'f'; initialId: string | null })
{
    const wa = useDmThreads(gender, 'wa');
    return <WhatsAppApp dm={wa} initialId={initialId} />;
}

// One app = one separate page, like /instagram. "Zpět na PC" returns straight to the internet screen.
function AppPage ({ app }: { app: AppId })
{
    const [player] = useState(playerCharacter);
    // ?thread=... (from a notice) opens that conversation straight away.
    const thread = new URLSearchParams(window.location.search).get('thread');
    useIncomingMessages(player.gender, app === 'whatsapp' ? 'wa' : app === 'sms' ? 'sms' : undefined);
    useLockScroll();
    useAutoCloseOnlineQuest(player.id);

    return (
        <div className="app-page">
            <NotificationBar />
            <ContactScoreToast />
            <div className={`app-window app-${app}`}>
                <header className="app-header">
                    <button className="app-back-pc" onClick={() => { window.location.href = withBase(`/play?postava=${player.id}&pc=1`); }}>← Zpět na PC</button>
                    <b>{TITLES[app]}</b>
                    <span style={{ width: 90 }} />
                </header>
                <div className="app-body">
                    {app === 'tiktok' && <TikTokApp />}
                    {app === 'youtube' && <YouTubeApp />}
                    {app === 'facebook' && <FacebookApp />}
                    {app === 'whatsapp' && <WhatsAppPage gender={player.gender} initialId={thread} />}
                    {app === 'games' && <GamesApp />}
                    {app === 'music' && <MusicApp />}
                    {app === 'photos' && <PhotosApp />}
                    {app === 'sms' && <SmsApp initialSender={thread} />}
                    {app === 'google' && <GoogleApp />}
                </div>
            </div>
        </div>
    );
}

export default AppPage;
