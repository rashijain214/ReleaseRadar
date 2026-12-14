import mongoose from "mongoose";

const webhookEventSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    repositoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
    deliveryId: { type: String, required: true },
    eventType: { type: String, required: true },
    action: { type: String, default: "" },
    summary: { type: String, default: "" },
    processed: { type: Boolean, default: true },
    receivedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

webhookEventSchema.index({ userId: 1, deliveryId: 1 }, { unique: true });

export default mongoose.model("WebhookEvent", webhookEventSchema);
