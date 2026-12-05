import { useContactRating } from '../instagram/judge';

// The evaluation inside a chat, like the old man's final line: score out of 5 and the reason, and a note that the chat is over.
export function ContactRatingCard ({ id, ended }: { id: string; ended: boolean })
{
    const rating = useContactRating(id);
    if (!rating) return null;
    return (
        <div className="contact-rating">
            <div className="contact-rating-label">Hodnocení konverzace</div>
            <div className={`contact-rating-score ${rating.score >= 0 ? 'contact-toast-positive' : 'contact-toast-negative'}`}>
                Skóre: {rating.score > 0 ? `+${rating.score}` : rating.score} / 5
            </div>
            {rating.reason && <div className="contact-rating-reason">{rating.reason}</div>}
            {ended && <div className="contact-rating-end">Konverzace skončila.</div>}
        </div>
    );
}
