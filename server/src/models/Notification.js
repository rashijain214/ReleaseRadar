import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, default: "" },
    url: { type: String, default: "" },
    deliveryId: { type: String, default: null },
    readAt: { type: Date, default: null }
  },
  { timestamps: true }
);
notificationSchema.index(
  { userId: 1, deliveryId: 1 },
  { unique: true, partialFilterExpression: { deliveryId: { $type: "string" } } }
);

export default mongoose.model("Notification", notificationSchema);
