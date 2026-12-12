CREATE TABLE IF NOT EXISTS visitor_data (
  visitor_id uuid PRIMARY KEY,
  poem_favourites jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(poem_favourites) = 'array'),
  sky_wishes jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(sky_wishes) = 'array'),
  caption_requests integer NOT NULL DEFAULT 0,
  caption_window_started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE visitor_data
  ADD COLUMN IF NOT EXISTS caption_requests integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS caption_window_started_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS photo_results (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  visitor_id uuid NOT NULL,
  caption text NOT NULL CHECK (char_length(caption) BETWEEN 1 AND 500),
  image_url text CHECK (image_url ~ '^https://'),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE photo_results ALTER COLUMN image_url DROP NOT NULL;

CREATE INDEX IF NOT EXISTS photo_results_visitor_created_idx
  ON photo_results (visitor_id, created_at DESC);
