console.log("Checking API key in database...");
import mongoose from "mongoose";
import { ApiKey } from "./shared/schema.js";

await mongoose.connect("mongodb://localhost:27017/nutterapi");
console.log("Connected to MongoDB");

const allKeys = await ApiKey.find({});
console.log(`Total API keys found: ${allKeys.length}`);

allKeys.forEach((key, index) => {
  console.log(`API Key ${index + 1}:`);
  console.log(`  ID: ${key._id}`);
  console.log(`  userId: ${key.userId}`);
  console.log(`  keyPrefix: ${key.keyPrefix}`);
  console.log(`  keyValue: ${key.keyValue ? "EXISTS" : "NOT SET"}`);
  console.log(`  isActive: ${key.isActive}`);
  console.log(`  keyHash length: ${key.keyHash.length}`);
});

process.exit(0);
