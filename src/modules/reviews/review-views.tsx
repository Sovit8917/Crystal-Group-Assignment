import type { ReactNode } from "react";
import type { Review, ReviewRevision } from "@/core/db/types";
import { dateTimeLabel, monthLabel } from "@/core/utils/format";
import { Badge, EmptyState, RatingBar, statusTone } from "@/components/ui/primitives";
import { band, bandLabel, overall, toPct } from "@/modules/analytics/compute";

export function ReviewCard({ review, children }: { review: Review; children?: ReactNode }) {
  const pct = toPct(overall(review));
  return (
    <article className="review">
      <header>
        <div>
          <h3>{monthLabel(review.month, true)}</h3>
          <p className="muted small">
            Overall {overall(review).toFixed(1)} / 5 · <Badge tone={band(pct)}>{bandLabel(band(pct))}</Badge>
          </p>
        </div>
        <Badge tone={statusTone(review.status)}>{review.status}</Badge>
      </header>
      <div className="ratings">
        <RatingBar label="Output quality" value={review.quality} />
        <RatingBar label="Attendance" value={review.attendance} />
        <RatingBar label="Teamwork" value={review.teamwork} />
      </div>
      <p className="comment">{review.comment}</p>
      {children}
    </article>
  );
}

export function ReviewList({ reviews, empty, children }: { reviews: Review[]; empty: string; children?: (r: Review) => ReactNode }) {
  if (!reviews.length) return <EmptyState title="No reviews yet">{empty}</EmptyState>;
  return (
    <div className="review-list">
      {reviews.map((r) => (
        <ReviewCard key={r.id} review={r}>
          {children?.(r)}
        </ReviewCard>
      ))}
    </div>
  );
}

export function RevisionHistory({ revisions }: { revisions: ReviewRevision[] }) {
  if (!revisions.length) return <p className="muted small">No earlier versions. Edits to a saved review appear here.</p>;
  return (
    <ul className="history">
      {revisions.map((r) => (
        <li key={r.id}>
          <b>{r.reviews?.month ? monthLabel(r.reviews.month, true) : "Review"}</b>
          <span>
            Previous version replaced {dateTimeLabel(r.revised_at)}: quality {r.quality}, attendance {r.attendance}, teamwork {r.teamwork} ({r.status})
          </span>
          <q>{r.comment.length > 220 ? `${r.comment.slice(0, 220)}…` : r.comment}</q>
        </li>
      ))}
    </ul>
  );
}

/** Employee-facing feedback history: newest first, one entry per month. */
export function FeedbackTimeline({ reviews, empty, children }: { reviews: Review[]; empty: string; children?: (r: Review) => ReactNode }) {
  if (!reviews.length) return <EmptyState title="No feedback yet">{empty}</EmptyState>;
  return (
    <ol className="timeline">
      {reviews.map((r) => {
        const pct = toPct(overall(r));
        return (
          <li key={r.id}>
            <span className={`tl-dot tone-${band(pct)}`} aria-hidden />
            <article className="tl-card">
              <header>
                <div>
                  <h3>{monthLabel(r.month, true)}</h3>
                  <p className="muted small">Reviewed {dateTimeLabel(r.created_at)}</p>
                </div>
                <div className="row small-gap">
                  <Badge tone={band(pct)}>{pct}% · {bandLabel(band(pct))}</Badge>
                  <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                </div>
              </header>
              <div className="ratings">
                <RatingBar label="Output quality" value={r.quality} />
                <RatingBar label="Attendance" value={r.attendance} />
                <RatingBar label="Teamwork" value={r.teamwork} />
              </div>
              <p className="comment">{r.comment}</p>
              {children?.(r)}
            </article>
          </li>
        );
      })}
    </ol>
  );
}
