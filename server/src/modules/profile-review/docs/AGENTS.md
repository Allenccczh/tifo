# Profile review results

- Explicit player, team, and agent profile submissions create or reuse a pending round while holding the profile row lock. User cancellation ends that round. Older profiles have no retroactive round.
- GET /profile-reviews/current/:kind and GET /profile-reviews/:id return only the authenticated owner's records.
- POST /profile-reviews/jobs/:id finds or opens a job review for the owning team, agent or authorized publisher. The job row lock serializes this with moderation.
- Admin moderation resolves pending rounds in the same transaction. Closing, deleting or reassigning the job cancels pending rounds.
