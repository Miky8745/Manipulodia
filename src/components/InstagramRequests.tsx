import { DM_USERS } from '../instagram/dm';
import { DmAvatar } from './InstagramMessages';

// The two chat users who sent the player a follow request (the contest account is not a person, so it does not).
const REQUEST_IDS = ['eliska', 'marek'];
export const REQUEST_USERS = DM_USERS.filter(u => REQUEST_IDS.includes(u.id));

type Answer = 'accepted' | 'deleted';

// Opened by the heart in the header: received follow requests from people the player also chats with.
export function RequestsView ({ onClose, answers, setAnswer }: {
    onClose: () => void;
    answers: Record<string, Answer>;
    setAnswer: (id: string, answer: Answer) => void;
})
{
    return (
        <div className="ig-dm">
            <header className="ig-header">
                <button className="ig-back ig-back-pc" onClick={onClose}>← Zpět</button>
                <b>Aktivita</b>
                <span style={{ width: 60 }} />
            </header>
            <div className="ig-req-list">
                <div className="ig-req-title">Žádosti o sledování</div>
                {REQUEST_USERS.map(u =>
                {
                    const answer = answers[u.id];
                    return (
                        <div key={u.id} className="ig-req-row">
                            <DmAvatar user={u} size={48} />
                            <div className="ig-req-text">
                                <b>{u.name}</b>
                                <span>{u.handle}</span>
                                <small>{answer === 'accepted' ? 'Žádost přijata' : answer === 'deleted' ? 'Žádost smazána' : 'Chce tě sledovat'}</small>
                            </div>
                            {!answer && (
                                <div className="ig-req-actions">
                                    <button className="ig-req-confirm" onClick={() => setAnswer(u.id, 'accepted')}>Potvrdit</button>
                                    <button className="ig-req-delete" onClick={() => setAnswer(u.id, 'deleted')}>Smazat</button>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
