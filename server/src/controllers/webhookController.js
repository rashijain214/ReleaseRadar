import crypto from "node:crypto";
import Repository from "../models/Repository.js";
import WorkflowRun from "../models/WorkflowRun.js";
import Release from "../models/Release.js";
import Deployment from "../models/Deployment.js";
import Notification from "../models/Notification.js";
import WebhookEvent from "../models/WebhookEvent.js";
import { config } from "../config/env.js";

const supportedEvents = new Set(["workflow_run", "deployment", "deployment_status", "release", "push"]);

export function createGitHubSignature(rawBody, secret) {
  return `sha256=${crypto.createHmac("sha256", secret).update(rawBody).digest("hex")}`;
}

export function verifyGitHubSignature(rawBody, signature, secret) {
  if (!Buffer.isBuffer(rawBody) || typeof signature !== "string" || !secret) return false;
  const expected = Buffer.from(createGitHubSignature(rawBody, secret));
  const provided = Buffer.from(signature);
  return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
}

export async function githubWebhook(req, res) {
  if (!config.githubWebhookSecret) {
    return res.status(503).json({ error: "GitHub webhook verification is not configured." });
  }
  if (!Buffer.isBuffer(req.body)) {
    return res.status(400).json({ error: "Expected a raw JSON webhook body." });
  }
  const signature = req.get("x-hub-signature-256") || "";
  if (!verifyGitHubSignature(req.body, signature, config.githubWebhookSecret)) {
    return res.status(401).json({ error: "Invalid webhook signature." });
  }

  let payload;
  try {
    payload = JSON.parse(req.body.toString("utf8"));
  } catch {
    return res.status(400).json({ error: "Invalid JSON payload." });
  }

  const event = req.get("x-github-event") || "unknown";
  const deliveryId = req.get("x-github-delivery") || "";
  if (!deliveryId) return res.status(400).json({ error: "Missing GitHub delivery ID." });
  if (!supportedEvents.has(event)) return res.status(202).json({ received: true, ignored: true });

  const repo = payload.repository;
  if (!repo?.id) return res.status(202).json({ received: true, ignored: true });

  const trackedRepositories = await Repository.find({
    githubId: String(repo.id),
    isMonitored: true
  });
  if (!trackedRepositories.length) return res.status(202).json({ received: true, ignored: true });

  const workflow = payload.workflow_run;
  const release = payload.release;
  const deployment = payload.deployment;
  const status = payload.deployment_status;
  const action = payload.action || "";

  for (const tracked of trackedRepositories) {
    let title = `${event} event received`;
    let message = repo.full_name || tracked.fullName;
    let url = repo.html_url || tracked.htmlUrl;

    if (event === "workflow_run" && workflow) {
      await WorkflowRun.findOneAndUpdate(
        { repositoryId: tracked._id, githubId: String(workflow.id) },
        {
          userId: tracked.userId,
          repositoryId: tracked._id,
          githubId: String(workflow.id),
          name: workflow.name || "",
          workflowName: workflow.name || "",
          status: workflow.status || "unknown",
          conclusion: workflow.conclusion || null,
          branch: workflow.head_branch || "",
          headSha: workflow.head_sha || "",
          commitMessage: workflow.head_commit?.message || "",
          event: workflow.event || "",
          htmlUrl: workflow.html_url || "",
          runNumber: workflow.run_number,
          startedAt: workflow.run_started_at ? new Date(workflow.run_started_at) : null,
          completedAt: workflow.updated_at && workflow.status === "completed" ? new Date(workflow.updated_at) : null,
          durationMs: workflow.run_started_at && workflow.updated_at && workflow.status === "completed"
            ? Math.max(0, new Date(workflow.updated_at).getTime() - new Date(workflow.run_started_at).getTime())
            : null,
          updatedAtGitHub: workflow.updated_at ? new Date(workflow.updated_at) : null
        },
        { upsert: true, setDefaultsOnInsert: true }
      );
      title = `Workflow ${workflow.conclusion || workflow.status || "updated"}`;
      message = `${tracked.fullName} · ${workflow.name || "Workflow run"}`;
      url = workflow.html_url || url;
    } else if (event === "release" && release) {
      await Release.findOneAndUpdate(
        { repositoryId: tracked._id, githubId: String(release.id) },
        {
          userId: tracked.userId,
          repositoryId: tracked._id,
          githubId: String(release.id),
          tagName: release.tag_name || "",
          name: release.name || "",
          body: release.body || "",
          author: release.author?.login || "",
          htmlUrl: release.html_url || "",
          draft: Boolean(release.draft),
          prerelease: Boolean(release.prerelease),
          publishedAt: release.published_at ? new Date(release.published_at) : null
        },
        { upsert: true, setDefaultsOnInsert: true }
      );
      title = "Release published";
      message = `${tracked.fullName} · ${release.tag_name || "release"}`;
      url = release.html_url || url;
    } else if (["deployment", "deployment_status"].includes(event) && deployment) {
      await Deployment.findOneAndUpdate(
        { repositoryId: tracked._id, githubId: String(deployment.id) },
        {
          userId: tracked.userId,
          repositoryId: tracked._id,
          githubId: String(deployment.id),
          environment: deployment.environment || "",
          ref: deployment.ref || "",
          state: status?.state || "queued",
          description: status?.description || "",
          htmlUrl: status?.environment_url || status?.target_url || "",
          deployedAt: deployment.created_at ? new Date(deployment.created_at) : null
        },
        { upsert: true, setDefaultsOnInsert: true }
      );
      title = `Deployment ${status?.state || "updated"}`;
      message = `${tracked.fullName} · ${deployment.environment || deployment.ref || "environment"}`;
      url = status?.environment_url || status?.target_url || url;
    } else if (event === "push") {
      title = "Repository updated";
      message = `${tracked.fullName} · ${payload.head_commit?.message || "New push"}`;
      url = payload.compare || url;
    }

    await Notification.updateOne(
      { userId: tracked.userId, deliveryId },
      {
        $setOnInsert: {
          userId: tracked.userId,
          deliveryId,
          type: event,
          title,
          message,
          url
        }
      },
      { upsert: true }
    );
    await WebhookEvent.updateOne(
      { userId: tracked.userId, deliveryId },
      {
        $setOnInsert: {
          userId: tracked.userId,
          repositoryId: tracked._id,
          deliveryId,
          eventType: event,
          action,
          summary: message,
          processed: true
        }
      },
      { upsert: true }
    );
  }

  return res.status(202).json({ received: true, repositories: trackedRepositories.length });
}
