# ReleaseRadar Security Review

## Scope and limits

This is a source-level security baseline review of the current application, not a penetration test, formal audit, or guarantee of security. No production environment, GitHub OAuth app, or external webhook delivery was available for verification.

## Controls observed

- Passwords are hashed; password hashes and GitHub access tokens are excluded from normal user projections.
- GitHub access tokens are encrypted using AES-256-GCM and require a stable server-side `ENCRYPTION_KEY`.
- OAuth state is signed, short-lived, compared with an HttpOnly state cookie, and checked before token exchange.
- Webhook signatures are calculated over the raw request body and compared using a timing-safe comparison.
- Webhook processing is restricted to monitored repositories and persists per-user delivery records with unique keys.
- Authenticated API operations scope database queries by the authenticated user.
- Helmet, configured-origin CORS, JSON/raw-body size limits, API rate limiting, and stricter authentication rate limiting are present.
- `.env` files and `node_modules` are ignored by Git; `.env.example` contains placeholders.

## Residual risks and required actions

1. **Dependency advisories:** A prior `npm audit --omit=dev` identified critical MongoDB/Mongoose-related advisories and high/moderate React Router advisories. This finding has not been re-audited or resolved in this work. Run a fresh audit against the lockfile and update dependencies with compatibility tests before production.
2. **Browser token storage:** The client stores its JWT in `localStorage`; a successful XSS could expose it. Consider an HttpOnly, Secure, SameSite cookie/session architecture and appropriate CSRF protections before handling sensitive production accounts.
3. **Rate limiting across instances:** The current rate limiter uses its default in-process store. Multiple API instances do not share counters; use a shared store if horizontally scaling.
4. **OAuth authorization scope:** The requested GitHub OAuth scopes include `repo`, which grants broad repository access. Use the narrowest suitable permissions and clearly disclose why private-repository access is needed.
5. **Operational secrets:** Production must use a secret manager/environment settings, HTTPS, restricted MongoDB network access, and separate production credentials. Back up `ENCRYPTION_KEY` securely; rotating it without re-encrypting stored tokens makes them unreadable.
6. **Recovery and account lifecycle:** There is no email verification or user-facing password reset flow. The local administrative reset script is not a production recovery mechanism.
7. **Production verification:** Validate CORS origins, callback URLs, webhook signatures/retries, log redaction, backups, and account isolation in the actual deployment before inviting users.

## Security test evidence

`npm test` includes a focused signature test that accepts a matching raw-body HMAC and rejects body tampering or a wrong secret. This does not constitute end-to-end webhook or penetration testing.
