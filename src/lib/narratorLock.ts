// The narrator's windows can be skipped only after a short wait, so the text is actually read. StoryDialogBox sets the lock
// whenever such a window appears; every way of skipping (the button, Enter / Space / Esc, the touch "OK") checks it.
let until = 0;
export const NARRATOR_SKIP_S = 5;
export const lockNarrator = (seconds = NARRATOR_SKIP_S) => { until = Date.now() + seconds * 1000; };
export const unlockNarrator = () => { until = 0; };
export const narratorLocked = () => Date.now() < until;
