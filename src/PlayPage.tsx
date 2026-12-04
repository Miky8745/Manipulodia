import { useLayoutEffect, useRef } from 'react';
import StartPlayGame from './game/playMain';

function PlayPage()
{
    const game = useRef<Phaser.Game | null>(null);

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
        <div id="app">
            <div id="game-container"></div>
        </div>
    );
}

export default PlayPage;
