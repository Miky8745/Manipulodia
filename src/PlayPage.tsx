import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EventBus } from './game/EventBus';
import StartPlayGame from './game/playMain';
import { LeaveRoomButton } from './LeaveRoomButton';
import { ComputerButton } from './ComputerButton';
import { OnlineWorldButton } from './OnlineWorldButton';
import { StoryDialogBox } from './StoryDialogBox';
import { PetCatButton } from './PetCatButton';
import { NotificationBar } from './notify/NotificationBar';
import { useIncomingMessages } from './notify/useIncomingMessages';
import { playerCharacter } from './apps/player';
import { restartPlatform } from './session';

function PlayPage()
{
    const game = useRef<Phaser.Game | null>(null);
    // New accounts write on their own while the player walks around; a pop-up opens the app.
    // Messages only arrive while the avatar is inside the internet environment.
    const [online, setOnline] = useState(false);
    useEffect(() => {
        EventBus.on('online-world-state', setOnline);
        return () => { EventBus.off('online-world-state', setOnline); };
    }, []);
    useIncomingMessages(playerCharacter().gender, undefined, online);

    useLayoutEffect(() => {
        if (game.current === null)
        {
            game.current = StartPlayGame('game-container');
        }

        return () => {
            game.current?.destroy(true);
            game.current = null;
        };
    }, []);

    // R: restart /play from scratch, keeping the nickname and the chosen character.
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key.toLowerCase() !== 'r' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
            const target = event.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;

            const params = new URLSearchParams({ postava: playerCharacter().id });
            const prezdivka = new URLSearchParams(window.location.search).get('prezdivka');
            if (prezdivka) params.set('prezdivka', prezdivka);
            window.location.href = `/play?${params.toString()}`;
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    return (
        <div id="app" className="play-app">
            <div className="game-stage">
                <div id="game-container"></div>
                <LeaveRoomButton />
                <ComputerButton />
                <OnlineWorldButton />
                <StoryDialogBox />
                <PetCatButton />
                <NotificationBar />
                <button className="leave-room-button" style={{ top: 8, right: 8, bottom: 'auto', width: 'auto', padding: '0 10px', height: 34 }} onClick={restartPlatform}>Restart platformy</button>
            </div>
        </div>
    );
}

export default PlayPage;
