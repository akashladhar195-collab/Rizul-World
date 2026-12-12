"use strict";

const { createHandler, HttpError, jsonBody } = require("../server/handler");
const { getDatabase } = require("../server/database");

module.exports = createHandler(["POST"], async (req, res, visitorId) => {
  const body = jsonBody(req);
  if (typeof body.caption !== "string" || !body.caption.trim() || body.caption.trim().length > 500) {
    throw new HttpError(400, "caption must contain between 1 and 500 characters.");
  }
  let imageUrl;
  if (body.imageUrl !== undefined && body.imageUrl !== null && body.imageUrl !== "") {
    if (typeof body.imageUrl !== "string" || body.imageUrl.length > 2048) {
      throw new HttpError(400, "imageUrl must be a valid HTTPS URL.");
    }
    try {
      imageUrl = new URL(body.imageUrl);
    } catch {
      throw new HttpError(400, "imageUrl must be a valid HTTPS URL.");
    }
    if (imageUrl.protocol !== "https:" || imageUrl.username || imageUrl.password) {
      throw new HttpError(400, "imageUrl must be a valid HTTPS URL.");
    }
  }

  const sql = getDatabase();
  const [photo] = await sql`
    INSERT INTO photo_results (visitor_id, caption, image_url)
    VALUES (${visitorId}::uuid, ${body.caption.trim()}, ${imageUrl?.href ?? null})
    RETURNING id, created_at
  `;
  return res.status(201).json({ saved: true, id: photo.id, createdAt: photo.created_at });
});
