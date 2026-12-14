import mongoose from "mongoose";

const workflowRunSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    repositoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
    githubId: { type: String, required: true },
    name: { type: String, default: "" },
    workflowName: { type: String, default: "" },
    status: { type: String, default: "unknown" },
    conclusion: { type: String, default: null },
    branch: { type: String, default: "" },
    headSha: { type: String, default: "" },
    commitMessage: { type: String, default: "" },
    event: { type: String, default: "" },
    htmlUrl: { type: String, default: "" },
    runNumber: { type: Number, default: null },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    durationMs: { type: Number, default: null },
    updatedAtGitHub: { type: Date, default: null }
  },
  { timestamps: true }
);
workflowRunSchema.index({ repositoryId: 1, githubId: 1 }, { unique: true });

export default mongoose.model("WorkflowRun", workflowRunSchema);
