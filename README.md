# ReleaseRadar

ReleaseRadar is a MERN application for monitoring GitHub repositories, Actions workflows, releases, deployments, and webhook notifications. It reads real GitHub data through the GitHub REST API and stores user-scoped records in MongoDB. It does not seed or fabricate repository activity.

Source repository: https://github.com/rashijain214/ReleaseRadar

> **Status:** Local setup and build are documented. GitHub OAuth/webhook live flows and a public deployment have not yet been verified. See [the audit](docs/PROJECT_AUDIT.md), [testing report](docs/TESTING_REPORT.md), and [security review](docs/SECURITY_REVIEW.md) for current evidence and limitations.

## Features

- Email/password registration and login with password hashing and JWT-protected API routes.
- GitHub OAuth connection; GitHub access tokens are encrypted at rest.
- Paginated repository synchronization, repository search, and explicit monitoring controls.
- Workflow run synchronization and filtering; job listing for a selected run.
- Release and deployment synchronization for monitored repositories.
- HMAC-verified GitHub webhooks for workflow, release, deployment, and push events, with delivery deduplication.
- User-scoped notifications and analytics based on persisted GitHub records.
- Responsive React dashboard with loading, empty, and error states.

Some production capabilities remain incomplete; see [known limitations](#known-limitations).

## Requirements

- Node.js 24 or newer
- npm
- MongoDB (local or MongoDB Atlas)
- A GitHub OAuth App to connect accounts

## Local setup

1. Create a MongoDB Atlas cluster and database user. Allow your development IP in Atlas **Network Access**. Copy the driver connection string and replace its placeholders. URL-encode special characters in the database password.
2. Copy `.env.example` to `.env` in the project root and fill in the values. Generate distinct secrets for `JWT_SECRET` and `ENCRYPTION_KEY`:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

   Use a generated value as `ENCRYPTION_KEY`; use a separate long random secret for `JWT_SECRET`. Do not commit `.env`. Keep a secure backup of the encryption key; replacing it without re-encrypting records makes stored GitHub tokens unreadable.

3. Create a GitHub OAuth App. For local development, set its callback URL to `http://localhost:5174/api/github/callback`. Fill in `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.
4. For webhook testing, the API needs a public HTTPS URL reachable by GitHub. Set `GITHUB_WEBHOOK_SECRET` to the same secret configured in the GitHub webhook. Subscribe to `workflow_run`, `release`, `deployment`, `deployment_status`, and `push` as applicable.
5. From the project root run:

   ```powershell
   npm install
   npm run dev
   ```

   The API listens on port 3000 by default. Vite serves the client on port 5174 and proxies `/api`, `/healthz`, and `/readyz` to the API. If port 5173 is occupied, the Vite config does not force a port; Vite may choose another available port, so use the address it prints and update `FRONTEND_URL` and the OAuth callback accordingly.
6. Confirm `http://localhost:3000/readyz` returns `{"status":"ready"}`. Register an account, connect GitHub, sync repositories, and explicitly enable monitoring for repositories you want to track.

### Password recovery for local development

Email-based account recovery is not implemented. To reset a local development account, run `npm run reset-password --workspace server` from the project root and follow the hidden terminal prompts. This administrative script is not a public production password reset flow.

## Environment variables

See [.env.example](.env.example). The backend reads the project-root `.env` locally and requires these server-side values:

| Variable | Purpose |
|---|---|
| `PORT` | API port; hosting providers may assign this automatically. |
| `MONGODB_URI` | MongoDB connection string. |
| `JWT_SECRET` | Signs application access tokens. |
| `ENCRYPTION_KEY` | Base64-encoded 32-byte key used to encrypt GitHub tokens. |
| `FRONTEND_URL` | Allowed browser origin and post-OAuth redirect origin. |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth App credentials. |
| `GITHUB_CALLBACK_URL` | Exact OAuth callback URL registered with GitHub. |
| `GITHUB_WEBHOOK_SECRET` | HMAC secret configured on the GitHub webhook. |
| `VITE_API_BASE_URL` | Client build-time API base URL; use `/api` locally, or the deployed API origin ending in `/api`. |

Never put database credentials, JWT/encryption keys, OAuth client secrets, or webhook secrets in Vite-prefixed variables or client code.

## Architecture

```mermaid
flowchart LR
    Browser[React + Vite client] -->|JWT API requests| API[Express API]
    Browser -->|OAuth redirect| GitHub[GitHub OAuth and REST API]
    API -->|OAuth token exchange and REST calls| GitHub
    GitHub -->|Signed webhook deliveries| API
    API -->|User-scoped data and encrypted token| MongoDB[(MongoDB)]
```

- `client/`: React, TypeScript, Vite, Tailwind CSS, and Recharts.
- `server/`: Express API, authentication, GitHub integration, webhook processing, and Mongoose models.
- Liveness: `GET /healthz` returns `200` when the process responds.
- Readiness: `GET /readyz` returns `200` only when MongoDB is connected; otherwise it returns `503`.

## API outline

All data endpoints require `Authorization: Bearer <JWT>` unless noted.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/healthz`, `/readyz`, `/` | Liveness, readiness, and API status (no auth). |
| `POST` | `/api/auth/register` | Register with name, email, and password. |
| `POST` | `/api/auth/login` | Authenticate and obtain an access token. |
| `GET` | `/api/auth/me` | Return the authenticated user. |
| `GET` | `/api/github/connect` | Get a GitHub OAuth authorization URL. |
| `GET` | `/api/github/callback` | OAuth callback (registered callback URL; no bearer token). |
| `GET` | `/api/github/status` | Check GitHub/configuration connection status. |
| `DELETE` | `/api/github/disconnect` | Disconnect the authenticated user's GitHub account. |
| `POST` | `/api/github/sync` | Sync repositories and monitored repository data. |
| `GET` | `/api/github/repositories` | List/search repositories; supports `search` and `isMonitored`. |
| `PATCH` | `/api/github/repositories/:id/monitor` | Enable or disable monitoring. |
| `GET` | `/api/github/workflows` | List runs; supports `repositoryId`, `status`, and `search`. |
| `GET` | `/api/github/workflows/:id/jobs` | Get workflow jobs and steps from GitHub. |
| `GET` | `/api/github/releases` | List synchronized releases. |
| `GET` | `/api/github/deployments` | List synchronized deployments. |
| `GET` | `/api/github/analytics` | Return aggregate analytics and 30-day trends. |
| `GET` | `/api/notifications` | List notifications. |
| `PATCH` | `/api/notifications/:id/read` | Mark one notification as read. |
| `PATCH` | `/api/notifications/read-all` | Mark all notifications as read. |
| `GET` | `/api/webhooks/events` | List the authenticated user's persisted webhook events. |
| `POST` | `/api/webhooks/github` | Receive GitHub-signed webhook events (no bearer token). |

## Deploying a live website

This project has not been deployed yet. A typical split deployment uses Vercel for the static React client and Render (or another Node host) for the Express API, with MongoDB Atlas for persistence. The repository includes [Vercel build/routing configuration](vercel.json); you still need to create and configure both hosting services.

### API service (Render example)

1. Create a Render **Web Service** from the repository. Use the repository root as the service root, `npm install` as the build command, and `npm start` as the start command.
2. Add server environment variables from `.env.example` in the hosting dashboard. Set `NODE_ENV=production`, `FRONTEND_URL` to the final Vercel origin, and `GITHUB_CALLBACK_URL` to `https://<api-host>/api/github/callback`.
3. Set Atlas network access to permit the API host's outbound IPs, or use the provider's recommended restricted network configuration. Do not expose MongoDB publicly without access restrictions.
4. Check `https://<api-host>/readyz`; it should return HTTP 200 after MongoDB connects.

### Frontend (Vercel example)

1. Import the repository in Vercel with the repository root as the project root. The included `vercel.json` runs `npm ci`, builds the client, publishes `client/dist`, and routes client-side paths to the SPA.
2. Set `VITE_API_BASE_URL` to `https://<api-host>/api` in Vercel's build environment, then deploy.
3. Update API `FRONTEND_URL` to the exact deployed frontend origin. Register the API callback URL in the GitHub OAuth App and set the GitHub webhook URL to `https://<api-host>/api/webhooks/github`.
4. Test signup/login, OAuth callback, repository sync, monitored repository behavior, webhook delivery, and health/readiness using the deployed URLs.

Do not publish a live URL until the deployment and its core flows are actually verified. OAuth and webhook integrations require HTTPS and exact URL matching.

## Known limitations

- No email verification or user-facing password reset.
- Job logs and a complete workflow detail interface are not implemented.
- OAuth, GitHub synchronization, webhook delivery, and production hosting require user-provided configuration and have not been independently verified here.
- Automated tests are limited to four backend cases; no browser suite or live GitHub/MongoDB integration suite has been run.
- The production bundle currently triggers Vite's greater-than-500-kB chunk warning.
- Dependency advisories from a previous audit require a fresh audit and remediation review before public production use.

## Project documentation

- [Project audit](docs/PROJECT_AUDIT.md)
- [Testing report](docs/TESTING_REPORT.md)
- [Security review](docs/SECURITY_REVIEW.md)
- [Demo script](docs/DEMO_SCRIPT.md)
- [Submission email draft](docs/SUBMISSION_EMAIL.md)
- [AI development log](docs/AI_DEVELOPMENT_LOG.md)
