import { useLayoutEffect, useRef } from 'react';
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
    useIncomingMessages(playerCharacter().gender);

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
