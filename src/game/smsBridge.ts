// One-level re-export so game scenes can read the SMS unread count without deep relative imports.
export { unreadSmsCount } from '../instagram/sms';
export { playerGender } from '../lib/session';
export { isHacked } from '../lib/hack';
export { currentNick } from '../lib/session';
export { isTaskDone, markMini, miniDone, reportTask } from '../ai/progress';
export { GAMEMODE_KEY } from '../ai/sections';
