import type { Metadata } from "next";
import { SubmitButton } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/primitives";
import { requireRole } from "@/modules/auth/session";
import { acknowledgeReview } from "@/modules/reviews/actions";
import { reviewsFor } from "@/modules/reviews/queries";
import { ReviewList } from "@/modules/reviews/review-views";

export const metadata: Metadata = { title: "My reviews" };

export default async function MyReviews() {
  const { db, me } = await requireRole("employee");
  const reviews = await reviewsFor(db, me.id);
  return (
    <div className="stack-lg">
      <PageHeader title="My reviews" description="Your monthly performance reviews. Acknowledging a review confirms you have read it." actions={<a className="btn btn-secondary" href="/api/reports/csv">Download CSV</a>} />
      <ReviewList reviews={reviews} empty="Your manager's monthly reviews will appear here once published.">
        {(r) =>
          r.status === "published" && (
            <form action={acknowledgeReview}>
              <input type="hidden" name="id" value={r.id} />
              <SubmitButton pending="Acknowledging…">Acknowledge review</SubmitButton>
            </form>
          )
        }
      </ReviewList>
    </div>
  );
}
