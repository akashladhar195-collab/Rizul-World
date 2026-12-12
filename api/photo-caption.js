"use strict";

const { createHandler, ConfigurationError, HttpError, jsonBody } = require("../server/handler");
const { getDatabase } = require("../server/database");

const MODEL = "gemini-4-hydrogen";
const MAX_IMAGE_BYTES = 2_900_000;
const MAX_BASE64_LENGTH = 4_000_000;
const MAX_DAILY_REQUESTS = 10;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function isMatchingImageType(image, mimeType) {
  if (mimeType === "image/jpeg") return image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
  if (mimeType === "image/png") return image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return image.toString("ascii", 0, 4) === "RIFF" && image.toString("ascii", 8, 12) === "WEBP";
}

module.exports = createHandler(["POST"], async (req, res, visitorId) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new ConfigurationError("GEMINI_API_KEY is not configured.");

  const body = jsonBody(req);
  if (!ALLOWED_MIME_TYPES.has(body.mimeType)) {
    throw new HttpError(400, "Choose a JPEG, PNG, or WebP image.");
  }
  if (
    typeof body.imageData !== "string" ||
    body.imageData.length === 0 ||
    body.imageData.length > MAX_BASE64_LENGTH ||
    body.imageData.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(body.imageData)
  ) {
    throw new HttpError(400, "The compressed image data is invalid or too large.");
  }

  const image = Buffer.from(body.imageData, "base64");
  if (
    image.length === 0 ||
    image.length > MAX_IMAGE_BYTES ||
    image.toString("base64") !== body.imageData ||
    !isMatchingImageType(image, body.mimeType)
  ) {
    throw new HttpError(400, "The image data does not match its format or is too large.");
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 300) : "";
  const sql = getDatabase();
  const [quota] = await sql`
    INSERT INTO visitor_data (visitor_id, caption_requests, caption_window_started_at)
    VALUES (${visitorId}::uuid, 1, now())
    ON CONFLICT (visitor_id) DO UPDATE
    SET
      caption_requests = CASE
        WHEN visitor_data.caption_window_started_at < now() - interval '24 hours' THEN 1
        ELSE visitor_data.caption_requests + 1
      END,
      caption_window_started_at = CASE
        WHEN visitor_data.caption_window_started_at < now() - interval '24 hours' THEN now()
        ELSE visitor_data.caption_window_started_at
      END,
      updated_at = now()
    WHERE visitor_data.caption_window_started_at < now() - interval '24 hours'
      OR visitor_data.caption_requests < ${MAX_DAILY_REQUESTS}
    RETURNING caption_requests
  `;
  if (!quota) throw new HttpError(429, "This browser has reached its daily caption limit. Please try again tomorrow.");

  let upstream;
  try {
    upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            {
              text: `Write one warm, natural photo caption in no more than 25 words. Describe only what is visible; do not guess identities, relationships, or private facts.${prompt ? ` ${prompt}` : ""}`
            },
            { inline_data: { mime_type: body.mimeType, data: body.imageData } }
          ]
        }],
        generationConfig: { temperature: 0.6, maxOutputTokens: 80 }
      }),
      signal: AbortSignal.timeout(20000)
    });
  } catch (error) {
    console.error("Gemini caption request failed:", error instanceof Error ? error.message : "Unknown error");
    throw new HttpError(502, "The caption service could not be reached. Please try again.");
  }

  if (!upstream.ok) {
    console.error("Gemini caption request returned HTTP", upstream.status);
    if (upstream.status === 429) {
      throw new HttpError(429, "The free AI caption quota is temporarily unavailable. Please try again later.");
    }
    throw new HttpError(502, "The AI caption service returned an error. Please try again later.");
  }

  let result;
  try {
    result = await upstream.json();
  } catch {
    throw new HttpError(502, "The AI caption service returned an unreadable response.");
  }
  const caption = result.candidates?.[0]?.content?.parts
    ?.map((part) => typeof part.text === "string" ? part.text : "")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);
  if (!caption) throw new HttpError(502, "The AI could not create a caption for this photo.");

  return res.status(200).json({ caption });
});
