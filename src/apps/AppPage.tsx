import { useEffect, useState } from 'react';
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
import { GuideDrawer, type GuideStep } from '../components/GuideDrawer';
import { markMini } from '../ai/progress';
import type { AppId } from './appIds';
import { withBase } from '../lib/basePath';
import { useLockScroll } from '../lib/useLockScroll';
import { useAutoCloseOnlineQuest } from './useAutoCloseOnlineQuest';
import './apps.css';

const TITLES: Record<AppId, string> = { tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook', whatsapp: 'WhatsApp', games: 'Hry', music: 'Hudba', photos: 'Fotky', sms: 'Zprávy (SMS)', google: 'Google' };

// Right-hand "Návod" bar, only for the apps that are a step of the internet task (Instagram has its own in InstagramPage).
const APP_GUIDES: Partial<Record<AppId, { goal: string; steps: GuideStep[] }>> = {
    whatsapp: {
        goal: 'Zkontroluj, kdo ti píše na WhatsAppu, a nenech se zmanipulovat.',
        steps: [
            { title: '1. Otevři konverzaci', text: 'Klikni na kontakt v seznamu. Nové zprávy poznáš podle čísla vpravo.' },
            { title: '2. Odpovídej a sleduj', text: 'Piš si s kontaktem a všímej si, na co se vyptává, co po tobě chce a jestli na tebe netlačí.' },
            { title: '3. Rozhodni', text: 'Když ti to nesedí, přestaň psát a kontakt nahlas tlačítkem v hlavičce chatu.' },
            { title: '4. Hotovo', text: 'Vrať se tlačítkem „Zpět na PC“ a pokračuj na SMS.' }
        ]
    },
    sms: {
        goal: 'Zkontroluj SMS a nenech se napálit podvodným odkazem.',
        steps: [
            { title: '1. Otevři zprávu', text: 'Klikni na odesílatele v seznamu SMS.' },
            { title: '2. Pozor na odkazy', text: 'Než na odkaz klikneš, zamysli se: kdo ti píše, proč a chce po tobě něco rychle, nebo osobní údaje?' },
            { title: '3. Odpověz nebo nahlas', text: 'Na kontakt můžeš odpovědět, nebo ho nahlásit tlačítkem v hlavičce chatu.' },
            { title: '4. Hotovo', text: 'Vrať se tlačítkem „Zpět na PC“.' }
        ]
    }
};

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
    // Opening WhatsApp is the middle step of the internet task (Instagram → WhatsApp → SMS).
    useEffect(() => { if (app === 'whatsapp') markMini('whatsapp'); }, [app]);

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
            {APP_GUIDES[app] && <GuideDrawer storageKey={`${app}-guide-seen-v1`} goal={APP_GUIDES[app]!.goal} steps={APP_GUIDES[app]!.steps} theme={app as 'whatsapp' | 'sms'} />}
        </div>
    );
}

export default AppPage;
