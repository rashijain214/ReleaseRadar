import crypto from "node:crypto";
import axios from "axios";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import Repository from "../models/Repository.js";
import WorkflowRun from "../models/WorkflowRun.js";
import Release from "../models/Release.js";
import Deployment from "../models/Deployment.js";
import { config, hasGitHubOAuthConfig } from "../config/env.js";
import { githubErrorMessage, githubRequest } from "../services/github.js";
import { syncGitHubAccount } from "../services/sync.js";
import { decryptSecret, encryptSecret } from "../utils/encryption.js";

export function connectGitHub(req, res) {
  if (!hasGitHubOAuthConfig() || !config.jwtSecret) {
    return res.status(503).json({ error: "GitHub OAuth has not been configured on this server." });
  }
  const state = jwt.sign(
    { sub: req.user.id, purpose: "github-oauth" },
    config.jwtSecret,
    { expiresIn: "10m" }
  );
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `github_oauth_state=${encodeURIComponent(state)}; HttpOnly; SameSite=Lax; Path=/api/github/callback; Max-Age=600${secure}`
  );
  const params = new URLSearchParams({
    client_id: config.githubClientId,
    redirect_uri: config.githubCallbackUrl,
    scope: "read:user user:email repo",
    state
  });
  return res.json({ authorizationUrl: `https://github.com/login/oauth/authorize?${params.toString()}` });
}

export function serviceStatus(req, res) {
  return res.json({
    githubConnected: Boolean(req.user.githubLogin),
    githubOAuthConfigured: hasGitHubOAuthConfig(),
    webhookConfigured: Boolean(config.githubWebhookSecret),
    databaseReady: mongoose.connection.readyState === 1
  });
}

export async function disconnectGitHub(req, res) {
  await User.findByIdAndUpdate(req.user.id, {
    $unset: { githubId: 1, githubLogin: 1, githubAccessToken: 1 }
  });
  await Repository.updateMany({ userId: req.user.id }, { $set: { isMonitored: false } });
  return res.status(204).end();
}

export async function githubCallback(req, res) {
  const { code, state, error } = req.query;
  const stateCookie = (req.headers.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("github_oauth_state="))
    ?.slice("github_oauth_state=".length);
  res.setHeader(
    "Set-Cookie",
    `github_oauth_state=; HttpOnly; SameSite=Lax; Path=/api/github/callback; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`
  );
  let cookieState = "";
  try {
    cookieState = stateCookie ? decodeURIComponent(stateCookie) : "";
  } catch {
    cookieState = "";
  }
  const stateBytes = Buffer.from(String(state || ""));
  const cookieBytes = Buffer.from(cookieState);
  const stateMatchesCookie = stateBytes.length === cookieBytes.length
    && crypto.timingSafeEqual(stateBytes, cookieBytes);
  if (error || !code || !state || !stateMatchesCookie || !hasGitHubOAuthConfig() || !config.jwtSecret) {
    return res.redirect(`${config.clientUrl}/settings?github=error`);
  }

  try {
    const payload = jwt.verify(state, config.jwtSecret);
    if (payload.purpose !== "github-oauth") throw new Error("Invalid OAuth state");

    const tokenResponse = await axios.post(
      "https://github.com/login/oauth/access_token",
      {
        client_id: config.githubClientId,
        client_secret: config.githubClientSecret,
        code,
        redirect_uri: config.githubCallbackUrl
      },
      { headers: { Accept: "application/json" }, timeout: 15000 }
    );
    if (!tokenResponse.data.access_token) throw new Error("GitHub did not return an access token");

    const profileResponse = await axios.get("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenResponse.data.access_token}`,
        Accept: "application/vnd.github+json"
      },
      timeout: 15000
    });
    await User.findByIdAndUpdate(payload.sub, {
      githubId: String(profileResponse.data.id),
      githubLogin: profileResponse.data.login,
      githubAccessToken: encryptSecret(tokenResponse.data.access_token)
    });
    return res.redirect(`${config.clientUrl}/settings?github=connected`);
  } catch (error) {
    console.error("GitHub OAuth callback failed:", error.message);
    return res.redirect(`${config.clientUrl}/settings?github=error`);
  }
}

export async function syncRepositories(req, res) {
  const user = await User.findById(req.user.id).select("+githubAccessToken");
  if (!user?.githubAccessToken) {
    return res.status(409).json({ error: "Connect a GitHub account before syncing repositories." });
  }
  try {
    const plaintextToken = decryptSecret(user.githubAccessToken);
    const repositoryCount = await syncGitHubAccount({ ...user.toObject(), githubAccessToken: plaintextToken });
    return res.json({ repositoryCount });
  } catch (error) {
    return res.status(error.response?.status === 401 ? 401 : 502)
      .json({ error: githubErrorMessage(error) });
  }
}

export async function repositoryList(req, res) {
  const filter = { userId: req.user.id };
  if (req.query.isMonitored === "true" || req.query.isMonitored === "false") {
    filter.isMonitored = req.query.isMonitored === "true";
  }
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.fullName = { $regex: escaped, $options: "i" };
  }
  const repositories = await Repository.find(filter)
    .sort({ pushedAt: -1, fullName: 1 })
    .lean();
  return res.json({ repositories });
}

export async function updateRepositoryMonitoring(req, res) {
  if (!mongoose.isValidObjectId(req.params.id) || typeof req.body?.isMonitored !== "boolean") {
    return res.status(400).json({ error: "Repository ID and boolean isMonitored value are required." });
  }
  const repository = await Repository.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    { $set: { isMonitored: req.body.isMonitored } },
    { new: true, runValidators: true }
  ).lean();
  if (!repository) return res.status(404).json({ error: "Repository not found." });
  return res.json({ repository });
}

export async function workflowList(req, res) {
  const filter = { userId: req.user.id };
  if (req.query.repositoryId) {
    if (!mongoose.isValidObjectId(req.query.repositoryId)) {
      return res.status(400).json({ error: "Invalid repository ID." });
    }
    filter.repositoryId = req.query.repositoryId;
  }
  if (req.query.status) {
    const allowedStatuses = new Set(["queued", "in_progress", "completed"]);
    if (!allowedStatuses.has(req.query.status)) return res.status(400).json({ error: "Invalid workflow status." });
    filter.status = req.query.status;
  }
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [{ name: { $regex: escaped, $options: "i" } }, { branch: { $regex: escaped, $options: "i" } }];
  }
  const workflows = await WorkflowRun.find(filter)
    .populate("repositoryId", "fullName htmlUrl")
    .sort({ updatedAtGitHub: -1 })
    .limit(100)
    .lean();
  return res.json({ workflows });
}

export async function workflowJobs(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid workflow ID." });
  const workflow = await WorkflowRun.findOne({ _id: req.params.id, userId: req.user.id })
    .populate("repositoryId", "fullName")
    .lean();
  if (!workflow?.repositoryId) return res.status(404).json({ error: "Workflow run not found." });

  const user = await User.findById(req.user.id).select("+githubAccessToken");
  if (!user?.githubAccessToken) return res.status(409).json({ error: "Connect a GitHub account before viewing workflow jobs." });
  try {
    const token = decryptSecret(user.githubAccessToken);
    const { data } = await githubRequest(
      token,
      `/repos/${workflow.repositoryId.fullName}/actions/runs/${workflow.githubId}/jobs`,
      { per_page: 100 }
    );
    return res.json({
      jobs: (data.jobs || []).map((job) => ({
        id: job.id,
        name: job.name,
        status: job.status,
        conclusion: job.conclusion,
        startedAt: job.started_at,
        completedAt: job.completed_at,
        steps: (job.steps || []).map((step) => ({
          name: step.name,
          status: step.status,
          conclusion: step.conclusion,
          number: step.number
        }))
      }))
    });
  } catch (error) {
    const status = error.response?.status === 401 ? 401 : 502;
    return res.status(status).json({ error: githubErrorMessage(error) });
  }
}

export async function releaseList(req, res) {
  const releases = await Release.find({ userId: req.user.id })
    .populate("repositoryId", "fullName htmlUrl")
    .sort({ publishedAt: -1 })
    .limit(100)
    .lean();
  return res.json({ releases });
}

export async function deploymentList(req, res) {
  const deployments = await Deployment.find({ userId: req.user.id })
    .populate("repositoryId", "fullName htmlUrl")
    .sort({ deployedAt: -1 })
    .limit(100)
    .lean();
  return res.json({ deployments });
}

export async function analytics(req, res) {
  const userObjectId = new mongoose.Types.ObjectId(req.user.id);
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [totalRepositories, totalRuns, successfulRuns, failedRuns, completedRuns, deployments, totalReleases, durationResult, buildTrends, failureGroups] = await Promise.all([
    Repository.countDocuments({ userId: req.user.id, isMonitored: true }),
    WorkflowRun.countDocuments({ userId: req.user.id }),
    WorkflowRun.countDocuments({ userId: req.user.id, conclusion: "success" }),
    WorkflowRun.countDocuments({ userId: req.user.id, conclusion: "failure" }),
    WorkflowRun.countDocuments({ userId: req.user.id, conclusion: { $ne: null } }),
    Deployment.countDocuments({ userId: req.user.id }),
    Release.countDocuments({ userId: req.user.id, draft: false }),
    WorkflowRun.aggregate([
      { $match: { userId: userObjectId, durationMs: { $gte: 0 } } },
      { $group: { _id: null, averageDurationMs: { $avg: "$durationMs" }, sampleSize: { $sum: 1 } } }
    ]),
    WorkflowRun.aggregate([
      { $match: { userId: userObjectId, updatedAtGitHub: { $gte: since }, conclusion: { $ne: null } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$updatedAtGitHub" } },
          successful: { $sum: { $cond: [{ $eq: ["$conclusion", "success"] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ["$conclusion", "failure"] }, 1, 0] } }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    WorkflowRun.aggregate([
      { $match: { userId: userObjectId, conclusion: "failure" } },
      { $group: { _id: "$repositoryId", failures: { $sum: 1 } } },
      { $sort: { failures: -1 } },
      { $limit: 5 }
    ])
  ]);
  const repos = await Repository.find({
    userId: req.user.id,
    _id: { $in: failureGroups.map((row) => row._id) }
  }).select("_id fullName").lean();
  const repoNames = new Map(repos.map((repo) => [String(repo._id), repo.fullName]));
  const averageDurationMs = durationResult[0]?.averageDurationMs ?? null;
  return res.json({
    analytics: {
      totalRepositories,
      totalRuns,
      successfulRuns,
      failedRuns,
      completedRuns,
      successRate: completedRuns ? Math.round((successfulRuns / completedRuns) * 1000) / 10 : null,
      averageDurationMs,
      deployments,
      totalReleases,
      buildTrends: buildTrends.map((row) => ({
        date: row._id,
        successful: row.successful,
        failed: row.failed
      })),
      repositoryFailures: failureGroups.map((row) => ({
        repository: repoNames.get(String(row._id)) || "Repository",
        failures: row.failures
      }))
    }
  });
}
