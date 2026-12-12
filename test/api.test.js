"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const favourites = require("../api/favourites");
const photoCaption = require("../api/photo-caption");
const photos = require("../api/photos");
const wishes = require("../api/wishes");
const { getVisitorId } = require("../server/handler");

process.env.ANONYMOUS_SESSION_SECRET = "test-secret-with-at-least-32-bytes";
delete process.env.DATABASE_URL;
process.env.GEMINI_API_KEY = "test-api-key";

function response() {
  return {
    headers: {},
    statusCode: 200,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

async function invoke(handler, method, body) {
  const res = response();
  await handler({ method, body, headers: {} }, res);
  return res;
}

test("signed visitor identity is reused from its HTTP-only cookie", () => {
  const firstResponse = response();
  const firstId = getVisitorId({ headers: {} }, firstResponse);
  const cookie = firstResponse.headers["Set-Cookie"];

  assert.match(cookie, /^rizul_visitor=[0-9a-f-]+\.[A-Za-z0-9_-]+;/);
  assert.match(cookie, /HttpOnly/);
  const secondId = getVisitorId({ headers: { cookie: cookie.split(";")[0] } }, response());
  assert.equal(secondId, firstId);
});

test("favourites reject malformed poem IDs without contacting Neon", async () => {
  const res = await invoke(favourites, "PUT", { poemIds: ["valid-id", "bad id"] });

  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /invalid poem ID/);
});

test("sky wishes reject coordinates outside the canvas", async () => {
  const res = await invoke(wishes, "PUT", { wishes: [{ x: 1.1, y: 0.5 }] });

  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /between 0 and 1/);
});

test("photo metadata rejects non-HTTPS image URLs", async () => {
  const res = await invoke(photos, "POST", {
    caption: "A saved moment",
    imageUrl: "http://example.com/photo.webp"
  });

  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /HTTPS/);
});

test("photo caption endpoint rejects unsupported image formats", async () => {
  const res = await invoke(photoCaption, "POST", {
    mimeType: "image/gif",
    imageData: "R0lGODlh"
  });

  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /JPEG, PNG, or WebP/);
});

test("photo caption endpoint rejects malformed base64", async () => {
  const res = await invoke(photoCaption, "POST", {
    mimeType: "image/jpeg",
    imageData: "not-an-image"
  });

  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /invalid or too large/);
});

test("photo metadata endpoint rejects unsupported methods", async () => {
  const res = await invoke(photos, "GET");

  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.Allow, "POST");
});

test("database API reports missing connection configuration explicitly", async () => {
  const res = await invoke(favourites, "GET");

  assert.equal(res.statusCode, 503);
  assert.match(res.body.error, /not configured/);
});
