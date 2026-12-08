# Profile review notifications

- Explicit player, team, and agent profile submissions create or reuse a pending round while holding the profile row lock. User cancellation ends that round. Older profiles have no retroactive round.
- `POST /profile-reviews/jobs/:id` opens or looks up the review for a specific job. The publisher and the owning team or agent account may each subscribe. Closing or deleting a job ends pending rounds, and delivery rechecks the recipient's current authorization.
- The admin result transaction resolves the pending round and queues a send for subscribed owners. Repeating a moderation action cannot reopen the round.
- `GET /profile-reviews/current/:kind`, `GET /profile-reviews/:id` and `POST /profile-reviews/:id/decision` are owner-only. Subscription verifies the account's bound WeChat identity and records each decision once per client attempt.
- `PROFILE_REVIEW_TEMPLATE_ID` configures template 786. `PROFILE_REVIEW_REMINDER_MODE=trial` opens the experience mini program. `formal` opens the released mini program. Both modes allow users with a bound WeChat account to subscribe. Missing configuration keeps subscription and delivery off.
- Queue records are claimed before sending. An ambiguous result ends as `unconfirmed` to avoid duplicate delivery. Rejection reasons are only returned by the authenticated detail/current APIs.
- `POST /profile-reviews/jobs/:id` prepares a review for the publisher or team owner of a pending job, including previously submitted jobs. The job row lock serializes this with moderation. Review rounds are scoped to job and recipient. Closing, deleting or reassigning the job cancels pending rounds.
