import { Router } from "express";
import {
  analytics,
  connectGitHub,
  disconnectGitHub,
  deploymentList,
  githubCallback,
  releaseList,
  repositoryList,
  serviceStatus,
  syncRepositories,
  updateRepositoryMonitoring,
  workflowJobs,
  workflowList
} from "../controllers/githubController.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();
router.get("/connect", requireAuth, connectGitHub);
router.delete("/disconnect", requireAuth, asyncHandler(disconnectGitHub));
router.get("/status", requireAuth, serviceStatus);
router.get("/callback", asyncHandler(githubCallback));
router.post("/sync", requireAuth, asyncHandler(syncRepositories));
router.get("/repositories", requireAuth, asyncHandler(repositoryList));
router.patch("/repositories/:id/monitor", requireAuth, asyncHandler(updateRepositoryMonitoring));
router.get("/workflows", requireAuth, asyncHandler(workflowList));
router.get("/workflows/:id/jobs", requireAuth, asyncHandler(workflowJobs));
router.get("/releases", requireAuth, asyncHandler(releaseList));
router.get("/deployments", requireAuth, asyncHandler(deploymentList));
router.get("/analytics", requireAuth, asyncHandler(analytics));
export default router;
