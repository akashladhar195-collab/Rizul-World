"use strict";

const { createHandler, HttpError, jsonBody } = require("../server/handler");
const { getDatabase } = require("../server/database");

const MAX_FAVOURITES = 100;
const POEM_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,80}$/;

module.exports = createHandler(["GET", "PUT"], async (req, res, visitorId) => {
  if (req.method === "GET") {
    const sql = getDatabase();
    const [row] = await sql`
      SELECT poem_favourites
      FROM visitor_data
      WHERE visitor_id = ${visitorId}::uuid
    `;
    return res.status(200).json({ poemIds: row?.poem_favourites ?? [] });
  }

  const body = jsonBody(req);
  if (!Array.isArray(body.poemIds) || body.poemIds.length > MAX_FAVOURITES) {
    throw new HttpError(400, `poemIds must be an array of at most ${MAX_FAVOURITES} items.`);
  }
  if (body.poemIds.some((id) => typeof id !== "string" || !POEM_ID_PATTERN.test(id))) {
    throw new HttpError(400, "poemIds contains an invalid poem ID.");
  }

  const poemIds = [...new Set(body.poemIds)];
  const sql = getDatabase();
  await sql`
    INSERT INTO visitor_data (visitor_id, poem_favourites)
    VALUES (${visitorId}::uuid, ${JSON.stringify(poemIds)}::jsonb)
    ON CONFLICT (visitor_id) DO UPDATE
    SET poem_favourites = EXCLUDED.poem_favourites, updated_at = now()
  `;
  return res.status(200).json({ poemIds });
});
