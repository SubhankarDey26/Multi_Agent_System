import redis from "../../../shared/redis/redis.js";

const WINDOW_SECONDS = 60;
const LIMITS = Object.freeze({
  chat: 5,
  coding: 3,
  pdf: 3,
  pdfrag: 4,
  ppt: 3,
  vision: 3,
  imageanalyzer: 3,
  search: 5,
});

const INCREMENT_WITH_EXPIRY = `
  local count = redis.call("INCR", KEYS[1])
  if count == 1 then
    redis.call("EXPIRE", KEYS[1], ARGV[1])
  end
  return { count, redis.call("TTL", KEYS[1]) }
`;

export const checkAgentLimit = async (userId, agent) => {
  if (typeof userId !== "string" || !userId.trim()) {
    throw new TypeError("A user ID is required to check agent limits");
  }

  const normalizedAgent = typeof agent === "string" ? agent.trim().toLowerCase() : "";
  const limit = LIMITS[normalizedAgent];
  if (!limit) {
    throw new TypeError(`Unknown agent for rate limiting: ${agent}`);
  }

  const key = `rate:${userId.trim()}:${normalizedAgent}`;
  const [count, ttl] = await redis.eval(INCREMENT_WITH_EXPIRY, 1, key, WINDOW_SECONDS);
  const retryAfterSeconds = Math.max(Number(ttl), 1);

  return {
    allowed: Number(count) <= limit,
    limit,
    remaining: Math.max(limit - Number(count), 0),
    retryAfterSeconds,
  };
};
