import { useEffect, useState } from 'react';
import { EventBus } from '../game/EventBus';
import { isTaskDone, type TaskId } from '../ai/progress';
import { GAMEMODE_KEY } from '../pages/GamemodePage';
import { CHALET_PENDING_KEY } from '../game/scenes/playdemo/introStory';

// The current task, one short line at the top. Order of the story: the uncle in the maze first, then the rest.
const TASKS: { ids: TaskId[], text: string }[] = [
    { ids: ['labyrint'], text: 'Najdi v labyrintu strejdu u lavičky' },
    { ids: ['park'], text: 'Zajdi na lavičku v parku' },
    { ids: ['trida'], text: 'Zajdi do školní třídy k Pepovi' },
    { ids: ['snap-eliska', 'snap-marek'], text: 'Zkontroluj Snapchat u postele v pokoji' },
    { ids: ['odkaz'], text: 'Zkontroluj nové SMS v mobilu' },
    { ids: ['ig-eliska', 'ig-soutez', 'ig-marek'], text: 'Zkontroluj Instagram na počítači v pokoji' }
];

// Hidden while the story intro (picture + narrator + welcome) runs, and during the closing sequence.
export function TaskBanner ()
{
    // Story mode only: free play has no task banner.
    const [storyMode] = useState(() => { try { return localStorage.getItem(GAMEMODE_KEY) === 'pribehovka'; } catch { return false; } });
    const [visible, setVisible] = useState(() => { try { return localStorage.getItem(CHALET_PENDING_KEY) !== '1'; } catch { return true; } });
    const [outro, setOutro] = useState(false);
    const [, tick] = useState(0);

    useEffect(() => {
        const onIntroDone = () => setVisible(true);
        const onOutro = (on: boolean) => setOutro(on);
        EventBus.on('intro-done', onIntroDone);
        EventBus.on('outro-active', onOutro);
        const id = window.setInterval(() => tick(n => n + 1), 1000); // tasks are stored in localStorage: re-read them every second
        return () => { EventBus.off('intro-done', onIntroDone); EventBus.off('outro-active', onOutro); window.clearInterval(id); };
    }, []);

    const current = TASKS.find(t => !t.ids.every(isTaskDone));
    if (!storyMode || !visible || outro || !current) return null;

    return <div key={current.text} className="task-banner">{current.text}</div>;
}
