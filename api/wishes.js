"use strict";

const { createHandler, HttpError, jsonBody } = require("../server/handler");
const { getDatabase } = require("../server/database");

const MAX_WISHES = 50;

module.exports = createHandler(["GET", "PUT"], async (req, res, visitorId) => {
  if (req.method === "GET") {
    const sql = getDatabase();
    const [row] = await sql`
      SELECT sky_wishes
      FROM visitor_data
      WHERE visitor_id = ${visitorId}::uuid
    `;
    return res.status(200).json({ wishes: row?.sky_wishes ?? [] });
  }

  const body = jsonBody(req);
  if (!Array.isArray(body.wishes) || body.wishes.length > MAX_WISHES) {
    throw new HttpError(400, `wishes must be an array of at most ${MAX_WISHES} stars.`);
  }
  if (body.wishes.some((wish) =>
    !wish || typeof wish !== "object" ||
    !Number.isFinite(wish.x) || !Number.isFinite(wish.y) ||
    wish.x < 0 || wish.x > 1 || wish.y < 0 || wish.y > 1
  )) {
    throw new HttpError(400, "Each wish must have normalized x and y coordinates between 0 and 1.");
  }

  const wishes = body.wishes.map(({ x, y }) => ({
    x: Math.round(x * 10000) / 10000,
    y: Math.round(y * 10000) / 10000
  }));
  const sql = getDatabase();
  await sql`
    INSERT INTO visitor_data (visitor_id, sky_wishes)
    VALUES (${visitorId}::uuid, ${JSON.stringify(wishes)}::jsonb)
    ON CONFLICT (visitor_id) DO UPDATE
    SET sky_wishes = EXCLUDED.sky_wishes, updated_at = now()
  `;
  return res.status(200).json({ wishes });
});
