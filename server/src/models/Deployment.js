import mongoose from "mongoose";

const deploymentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    repositoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
    githubId: { type: String, required: true },
    environment: { type: String, default: "" },
    ref: { type: String, default: "" },
    state: { type: String, default: "unknown" },
    description: { type: String, default: "" },
    htmlUrl: { type: String, default: "" },
    deployedAt: { type: Date, default: null }
  },
  { timestamps: true }
);
deploymentSchema.index({ repositoryId:  1, githubId: 1 }, { unique: true });

export default mongoose.model("Deployment", deploymentSchema);
