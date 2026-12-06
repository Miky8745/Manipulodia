import { useEffect, useState } from 'react';
import { EventBus } from '../../game/EventBus';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';

// Shown while the player stands in the maze entry area; pressing it (or Enter) enters the maze.
// Same look as the pen button (the .computer-button class also lets the Enter key find it).
export function MazeButton ()
{
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const onMazeZone = (atMaze: boolean) => setVisible(atMaze);
        EventBus.on('maze-zone', onMazeZone);
        return () => { EventBus.off('maze-zone', onMazeZone); };
    }, []);

    if (!visible) return null;

    return (
        <div className="computer-button-frame computer-button-frame-low">
            <button className="computer-button maze-button" onClick={() => EventBus.emit('enter-maze-request')}>
                Vstoupit do bludiště
            </button>
        </div>
    );
}
