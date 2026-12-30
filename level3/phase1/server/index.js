import express from "express";
import dotenv from "dotenv";
import crypto from "node:crypto";
import connectDb from "./lib/db.js";
import User from "./model/user.model.js";
import Redis from "ioredis";
import rateLimiter from "./middleware/ratelimit.js";
import sendEmail from "./lib/sendEmail.js";
import emailQueue from "./queue.js";

dotenv.config();

const port = process.env.PORT || 5000;
const app = express();
export const redis = new Redis(process.env.REDIS_URL);

app.use(express.json());

app.get("/", (req, res) => {
  return res.status(200).json({ message: `hello ${process.env.SERVER_NAME}` });
});

app.post("/create", async (req, res) => {
  const { name, email, password } = req.body;
  const user = await User.create({ name, email, password });
  
  
  await emailQueue.add("send-email",{email})

  // Delete cache AFTER creating the user
  await redis.del("user:all");
  return res.json(user);
});

app.get("/get", rateLimiter,async (req, res) => {
  const user = await User.find({});
  return res.json(user);
});

app.get("/get-with-redis", async (req, res) => {
  const cached = await redis.get("user:all");
  if (cached) {
    return res.json(JSON.parse(cached));
  }

  const user = await User.find({});
  await redis.set("user:all", JSON.stringify(user), "EX", 3600); // Optional: 1 hr TTL
  return res.json(user);
});

app.post("/send-otp", async (req, res) => {
  const { email } = req.body;
  const otp = crypto.randomInt(100000, 1000000).toString();

  // ioredis syntax: "EX", seconds
  await redis.set(`otp:${email}`, otp, "EX", 30);
  return res.json({ otp });
});

app.post("/verify-otp", async (req, res) => {
  const { email, otp } = req.body;
  const cached_otp = await redis.get(`otp:${email}`);

  if (!cached_otp) {
    return res.status(400).json({ message: "OTP expired" });
  }
  if (cached_otp !== String(otp)) {
    return res.status(400).json({ message: "Incorrect OTP" });
  }

  await redis.del(`otp:${email}`);
  return res.json({ message: "OTP verified" });
});

async function startServer() {
  await connectDb();
  app.listen(port, () => {
    console.log(`Server started on port ${port}`);
  });
}

startServer();
