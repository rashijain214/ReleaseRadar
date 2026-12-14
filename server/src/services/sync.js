import Repository from "../models/Repository.js";
import WorkflowRun from "../models/WorkflowRun.js";
import Release from "../models/Release.js";
import Deployment from "../models/Deployment.js";
import { githubRequest, githubPaginatedList } from "./github.js";

export async function syncGitHubAccount(user) {
  const repositories = await githubPaginatedList(user.githubAccessToken, "/user/repos", {
    sort: "updated",
    affiliation: "owner,collaborator,organization_member"
  });

  for (const repo of repositories) {
    const savedRepo = await Repository.findOneAndUpdate(
      { userId: user._id, githubId: String(repo.id) },
      {
        userId: user._id,
        githubId: String(repo.id),
        fullName: repo.full_name,
        name: repo.name,
        owner: repo.owner.login,
        private: repo.private,
        description: repo.description || "",
        htmlUrl: repo.html_url,
        defaultBranch: repo.default_branch,
        language: repo.language || null,
        pushedAt: repo.pushed_at ? new Date(repo.pushed_at) : null
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    if (savedRepo.isMonitored) {
      await Promise.all([
        syncRuns(user, savedRepo),
        syncReleases(user, savedRepo),
        syncDeployments(user, savedRepo)
      ]);
      await Repository.updateOne({ _id: savedRepo._id, userId: user._id }, { $set: { lastSyncedAt: new Date() } });
    }
  }

  return repositories.length;
}

async function syncRuns(user, repository) {
  const runs = await githubPaginatedList(
    user.githubAccessToken,
    `/repos/${repository.fullName}/actions/runs`,
    {},
    "workflow_runs"
  );
  for (const run of runs) {
    await WorkflowRun.findOneAndUpdate(
      { repositoryId: repository._id, githubId: String(run.id) },
      {
        userId: user._id,
        repositoryId: repository._id,
        githubId: String(run.id),
        name: run.name || "",
        workflowName: run.name || "",
        status: run.status || "unknown",
        conclusion: run.conclusion || null,
        branch: run.head_branch || "",
        headSha: run.head_sha || "",
        commitMessage: run.head_commit?.message || "",
        event: run.event || "",
        htmlUrl: run.html_url || "",
        runNumber: run.run_number,
        startedAt: run.run_started_at ? new Date(run.run_started_at) : null,
        completedAt: run.updated_at && run.status === "completed" ? new Date(run.updated_at) : null,
        durationMs: run.run_started_at && run.updated_at && run.status === "completed"
          ? Math.max(0, new Date(run.updated_at).getTime() - new Date(run.run_started_at).getTime())
          : null,
        updatedAtGitHub: run.updated_at ? new Date(run.updated_at) : null
      },
      { upsert: true, setDefaultsOnInsert: true }
    );
  }
}

async function syncReleases(user, repository) {
  const releases = await githubPaginatedList(
    user.githubAccessToken,
    `/repos/${repository.fullName}/releases`,
    {}
  );
  for (const release of releases) {
    await Release.findOneAndUpdate(
      { repositoryId: repository._id, githubId: String(release.id) },
      {
        userId: user._id,
        repositoryId: repository._id,
        githubId: String(release.id),
        tagName: release.tag_name,
        name: release.name || "",
        body: release.body || "",
        author: release.author?.login || "",
        htmlUrl: release.html_url || "",
        draft: release.draft,
        prerelease: release.prerelease,
        publishedAt: release.published_at ? new Date(release.published_at) : null
      },
      { upsert: true, setDefaultsOnInsert: true }
    );
  }
}

async function syncDeployments(user, repository) {
  const deployments = await githubPaginatedList(
    user.githubAccessToken,
    `/repos/${repository.fullName}/deployments`,
    {}
  );
  for (const deployment of deployments) {
    const statusResponse = await githubRequest(
      user.githubAccessToken,
      `/repos/${repository.fullName}/deployments/${deployment.id}/statuses`,
      { per_page: 1 }
    );
    const latestStatus = statusResponse.data[0];
    await Deployment.findOneAndUpdate(
      { repositoryId: repository._id, githubId: String(deployment.id) },
      {
        userId: user._id,
        repositoryId: repository._id,
        githubId: String(deployment.id),
        environment: deployment.environment || "",
        ref: deployment.ref || "",
        state: latestStatus?.state || "queued",
        description: latestStatus?.description || "",
        htmlUrl: latestStatus?.environment_url || latestStatus?.target_url || "",
        deployedAt: deployment.created_at ? new Date(deployment.created_at) : null
      },
      { upsert: true, setDefaultsOnInsert: true }
    );
  }
}
