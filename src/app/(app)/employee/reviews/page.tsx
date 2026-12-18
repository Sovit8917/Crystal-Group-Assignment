import type { Metadata } from "next";
import { SubmitButton } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/primitives";
import { requireRole } from "@/modules/auth/session";
import { acknowledgeReview } from "@/modules/reviews/actions";
import { reviewsFor } from "@/modules/reviews/queries";
import { FeedbackTimeline } from "@/modules/reviews/review-views";

export const metadata: Metadata = { title: "My feedback" };

export default async function MyReviews() {
  const { db, me } = await requireRole("employee");
  const reviews = await reviewsFor(db, me.id);
  return (
    <div className="stack-lg">
      <PageHeader title="My feedback" description="Your monthly reviews, newest first. Acknowledging confirms you have read one." actions={<a className="btn btn-secondary" href="/api/reports/csv">Download CSV</a>} />
      <FeedbackTimeline reviews={reviews} empty="Your manager's monthly reviews will appear here once published.">
        {(r) =>
          r.status === "published" && (
            <form action={acknowledgeReview}>
              <input type="hidden" name="id" value={r.id} />
              <SubmitButton pending="Acknowledging…">Acknowledge feedback</SubmitButton>
            </form>
          )
        }
      </FeedbackTimeline>
    </div>
  );
}
