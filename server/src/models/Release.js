import mongoose from "mongoose";

const releaseSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    repositoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
    githubId: { type: String, required: true },
    tagName: { type: String, required: true },
    name: { type: String, default: "" },
    body: { type: String, default: "" },
    author: { type: String, default: "" },
    htmlUrl: { type: String, default: "" },
    draft: { type: Boolean, default: false },
    prerelease: { type: Boolean, default: false },
    publishedAt: { type: Date, default: null }
  },
  { timestamps: true }
);
releaseSchema.index({ repositoryId: 1, githubId: 1 }, { unique: true });

export default mongoose.model("Release", releaseSchema);
