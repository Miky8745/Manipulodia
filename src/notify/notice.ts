// Pop-up notices ("a message just arrived") shown as a bar at the top of every page.
import { withBase } from '../lib/basePath';

export type NoticeApp = 'instagram' | 'whatsapp' | 'sms';
export interface Notice { app: NoticeApp; title: string; text: string; thread?: string; }

export const NOTICE_EVENT = 'app-notice';
export const notify = (notice: Notice) => window.dispatchEvent(new CustomEvent<Notice>(NOTICE_EVENT, { detail: notice }));

// Page of the app (and the conversation inside it) that a notice opens.
export function noticeUrl (notice: Notice, avatarId: string)
{
    const params = new URLSearchParams({ postava: avatarId });
    if (notice.thread) params.set('thread', notice.thread);
    return withBase(`/${notice.app}?${params.toString()}`);
}
