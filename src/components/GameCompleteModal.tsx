import { useEffect, useState } from 'react';
import { GAME_COMPLETE_EVENT, isGameComplete, markCompleteShown, completeShown } from '../ai/progress';
import { playerCharacter } from '../apps/player';
import { currentNick } from '../lib/session';
import { withBase } from '../lib/basePath';

// Shown over the game once the player has finished every task (after the story dialog is closed).
export function GameCompleteModal ()
{
    const [open, setOpen] = useState(false);

    useEffect(() => {
        let timer = 0;
        const check = () => {
            if (!isGameComplete() || completeShown()) return;
            // Wait until the dialog of the last scene (its score and explanation) has been dismissed.
            if (document.querySelector('.story-dialog-box')) { timer = window.setTimeout(check, 800); return; }
            setOpen(true);
        };
        check();
        window.addEventListener(GAME_COMPLETE_EVENT, check);
        return () => { window.clearTimeout(timer); window.removeEventListener(GAME_COMPLETE_EVENT, check); };
    }, []);

    if (!open) return null;

    const close = () => { markCompleteShown(); setOpen(false); };
    const prehled = () => {
        markCompleteShown();
        const params = new URLSearchParams({ postava: playerCharacter().id });
        const nick = currentNick();
        if (nick) params.set('prezdivka', nick);
        window.location.href = withBase(`/konec?${params.toString()}`);
    };

    return (
        <div className="konec-modal-backdrop">
            <div className="konec-modal">
                <h2>Hra dokončena</h2>
                <p>Prošel/a jsi všechny situace. Chceš vidět, jak ti to šlo?</p>
                <button type="button" className="konec-modal-btn" onClick={prehled}>Zobrazit přehled</button>
                <button type="button" className="konec-modal-btn konec-modal-secondary" onClick={close}>Zavřít</button>
            </div>
        </div>
    );
}
