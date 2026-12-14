import mongoose from "mongoose";

const repositorySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    githubId: { type: String, required: true },
    fullName: { type: String, required: true },
    name: { type: String, required: true },
    owner: { type: String, required: true },
    private: { type: Boolean, default: false },
    isMonitored: { type: Boolean, default: false },
    description: { type: String, default: "" },
    htmlUrl: { type: String, required: true },
    defaultBranch: { type: String, default: "main" },
    language: { type: String, default: null },
    pushedAt: { type: Date, default: null },
    lastSyncedAt: { type: Date, default: null }
  },
  { timestamps: true }
);
repositorySchema.index({ userId: 1, githubId: 1 }, { unique: true });

export default mongoose.model("Repository", repositorySchema);
