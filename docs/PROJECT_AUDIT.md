# ReleaseRadar Project Audit

## Status at audit

ReleaseRadar is a React/Vite client and Express/Mongoose API that reads GitHub data and persists it in MongoDB. The client production build and four backend tests pass. MongoDB Atlas was reported ready during setup, but GitHub OAuth, webhook delivery, and public deployment have not been independently verified. This workspace has no Git repository or remote, so nothing has been published.

## Feature status

| Area | Status | Notes |
|---|---|---|
| Authentication | Implemented, partial production readiness | Registration/login, password hashing, JWT protection, input validation, and auth rate limiting exist. There is no user-facing email password reset or email verification. |
| GitHub OAuth | Implemented, requires configuration and live verification | OAuth state uses a signed token and HttpOnly cookie; access tokens are encrypted at rest. User must configure and verify a GitHub OAuth App and callback URL. |
| Repositories | Implemented | GitHub repository pages are fetched and upserted; monitored repositories can be searched and toggled. Sync behavior needs live account verification. |
| Workflows | Implemented, partial | Runs are stored for monitored repos, with status filters/search and a jobs endpoint. Job logs and a full workflow detail view are not provided. |
| Releases and deployments | Implemented, partial | Release metadata and deployment status are synchronized for monitored repos. Real account data has not been verified. |
| Webhooks | Implemented, requires live verification | Raw-body HMAC validation, supported event handling, monitored-repository filtering, persisted events, and delivery-ID deduplication are present. GitHub-to-public-endpoint delivery is untested. |
| Analytics | Implemented, limited scope | API computes totals, success rate, average duration, 30-day trends, and top repository failures from stored records. It does not imply data beyond the connected account or available GitHub history. |
| Notifications | Implemented | Owner-scoped listing, mark-read, and mark-all-read endpoints exist. |
| Security controls | Baseline implemented, review not exhaustive | Helmet, CORS allow-list, API/auth rate limits, auth validation, ownership filters, webhook signature verification, and encrypted GitHub tokens are present. See `SECURITY_REVIEW.md` for residual risks. |
| Tests | Limited | Four Node tests cover health, invalid auth input, and webhook signature verification. OAuth, database-backed operations, sync, ownership, webhooks end-to-end, and browser behavior are not covered. |
| Deployment | Not deployed | No production URL or hosting setup has been verified. Deployment instructions are in the README. |
| GitHub submission | Not published | No Git repository/remote is configured; GitHub authorization and explicit final push approval are required before publishing. |

## Next steps before public production use

1. Re-run a dependency vulnerability audit and address unresolved production advisories.
2. Configure production secrets, HTTPS origins, MongoDB network access, GitHub OAuth callback, and webhook URL.
3. Verify OAuth, sync, webhook deliveries, and account isolation with a real test account.
4. Deploy the API and frontend; verify health/readiness and core flows on their public URLs.
5. Run the tests/build and review all files for private configuration before staging or pushing.
6. Capture screenshots only after the public or local app contains real, authorized GitHub data.
