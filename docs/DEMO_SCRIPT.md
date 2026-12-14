# ReleaseRadar Demo Script

## Before recording

1. Start the API and client using the README setup instructions.
2. Confirm `/readyz` reports `ready`.
3. Configure and verify a test GitHub OAuth App, connect a test account, and sync repositories.
4. Mark at least one test repository as monitored. Use only data you are authorized to display.
5. If demonstrating webhooks, configure a reachable HTTPS endpoint and confirm a real GitHub delivery is accepted. Do not simulate or claim an event was received unless it was.
6. Hide browser tabs, email addresses, tokens, private repository names, and other personal data. Do not show secret values or `.env`.

## Walkthrough (about 3 minutes)

1. **Overview:** Sign in and explain that dashboard values come from synchronized GitHub records; point out the empty state if no repository has been connected.
2. **Connect GitHub:** Open settings, start OAuth, authorize the test account, and show the connected status. Mention that the GitHub OAuth App is configured by the operator.
3. **Repositories:** Sync, search for the test repository, and toggle monitoring. Explain that workflow, release, and deployment synchronization is limited to repositories the user marks as monitored.
4. **Pipelines:** Open the pipeline view, demonstrate status/search filtering, and open the associated GitHub run link. If job data is present, show the jobs returned by GitHub.
5. **Releases and deployments:** Show actual synchronized entries and follow their GitHub links. If there are no records, say so rather than using fabricated examples.
6. **Analytics and notifications:** Explain the available counts and 30-day trend; mark a notification as read if one exists.
7. **Close:** State what is configured, what was tested, and any limitations listed in the README/audit. Do not claim a live deployment unless you can show its verified URL and health status.
