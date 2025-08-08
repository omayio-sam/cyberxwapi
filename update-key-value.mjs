import mongoose from "mongoose";
import { ApiKey } from "./shared/schema.js";

const testKey = "a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6";

await mongoose.connect("mongodb://localhost:27017/nutterapi");
console.log("Updating API key with keyValue...");

const updated = await ApiKey.updateMany(
  { isActive: true },
  { $set: { keyValue: testKey } }
);

console.log(`Updated ${updated.modifiedCount} API keys`);

const check = await ApiKey.findOne({ keyValue: testKey });
console.log("Verification - found key by keyValue:", !!check);

process.exit(0);
