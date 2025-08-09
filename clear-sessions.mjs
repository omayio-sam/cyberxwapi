import mongoose from "mongoose";
import { WhatsAppSession, Instance } from "./shared/schema.js";

await mongoose.connect("mongodb://localhost:27017/nutterapi");
console.log("Connected to MongoDB");

// Delete all WhatsApp sessions
const deletedSessions = await WhatsAppSession.deleteMany({});
console.log(`Deleted ${deletedSessions.deletedCount} WhatsApp sessions`);

// Update all instances to disconnected
const updatedInstances = await Instance.updateMany(
  {}, 
  { 
    $set: { 
      status: "disconnected",
      phoneNumber: null,
      lastConnectedAt: null
    }
  }
);
console.log(`Updated ${updatedInstances.modifiedCount} instances to disconnected`);

console.log("✅ All WhatsApp data cleared successfully!");
process.exit(0);
