import { Redis } from "ioredis";
import { env } from "./env.js";
import { logger } from "./logger.js";

export const redis = new Redis(env.redisUrl);

redis.on("connect", () => logger.info("Redis connected"));
redis.on("error", (error: Error) =>
  logger.error({ err: error }, "Redis connection error")
);