"use strict";

const { createHmac, randomUUID, timingSafeEqual } = require("node:crypto");

const COOKIE_NAME = "rizul_visitor";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

class ConfigurationError extends Error {}

function getVisitorId(req, res) {
  const secret = process.env.ANONYMOUS_SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new ConfigurationError("ANONYMOUS_SESSION_SECRET must contain at least 32 bytes.");
  }

  const cookies = (req.headers.cookie || "").split(";").map((cookie) => cookie.trim());
  const value = cookies.find((cookie) => cookie.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
  const [visitorId, signature, ...extra] = (value || "").split(".");

  if (visitorId && signature && extra.length === 0 && UUID_PATTERN.test(visitorId)) {
    const expected = createHmac("sha256", secret).update(visitorId).digest();
    let received;
    try {
      received = Buffer.from(signature, "base64url");
    } catch {
      received = Buffer.alloc(0);
    }
    if (received.length === expected.length && timingSafeEqual(received, expected)) return visitorId;
  }

  const id = randomUUID();
  const signedId = createHmac("sha256", secret).update(id).digest("base64url");
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${id}.${signedId}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${secure}`
  );
  return id;
}

function jsonBody(req) {
  if (req.body && typeof req.body === "object" && !Array.isArray(req.body)) return req.body;
  if (typeof req.body === "string") {
    try {
      const parsed = JSON.parse(req.body);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    } catch {
      throw new HttpError(400, "The request body must be valid JSON.");
    }
  }
  throw new HttpError(400, "The request body must be a JSON object.");
}

function createHandler(methods, handler) {
  return async function handle(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    if (!methods.includes(req.method)) {
      res.setHeader("Allow", methods.join(", "));
      return res.status(405).json({ error: "Method not allowed." });
    }

    try {
      const visitorId = getVisitorId(req, res);
      await handler(req, res, visitorId);
    } catch (error) {
      if (error instanceof HttpError) {
        return res.status(error.status).json({ error: error.message });
      }
      if (error instanceof ConfigurationError) {
        console.error("API configuration error:", error.message);
        return res.status(503).json({ error: "This service is not configured. Check its Vercel environment variables." });
      }
      console.error("API request failed:", error instanceof Error ? error.message : "Unknown error");
      return res.status(500).json({ error: "The request could not be completed." });
    }
  };
}

module.exports = { ConfigurationError, HttpError, createHandler, getVisitorId, jsonBody };
