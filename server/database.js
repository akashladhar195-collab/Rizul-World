"use strict";

const { neon } = require("@neondatabase/serverless");
const { ConfigurationError } = require("./handler");

let client;

function getDatabase() {
  if (!process.env.DATABASE_URL) {
    throw new ConfigurationError("DATABASE_URL is not configured.");
  }
  if (!client) client = neon(process.env.DATABASE_URL);
  return client;
}

module.exports = { getDatabase };
