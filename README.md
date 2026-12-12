# A Little World for Rizul

A romantic, single-page keepsake made with HTML, CSS, and vanilla JavaScript. Vercel serves the static site and its small serverless API; Neon stores the visitor's favourites, sky stars, and photo-result metadata.

## Run and deploy

For a static-only preview, open `index.html` or run:

```sh
python3 -m http.server 4173
```

Visit `http://localhost:4173`. The API routes need Vercel's local development server (`vercel dev`) and the environment variables below.

To deploy the site and API together:

1. Create a Neon project and copy its pooled connection string.
2. In the Neon SQL Editor, run [`db/schema.sql`](./db/schema.sql).
3. Import this repository into Vercel. It uses `npm run build` and publishes `dist`.
4. Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/api-keys).
5. In Vercel **Settings → Environment Variables**, set `DATABASE_URL` to the Neon connection string, `ANONYMOUS_SESSION_SECRET` to a random secret of at least 32 bytes, and `GEMINI_API_KEY` to the Gemini key. Add them for Production (and Preview if needed), then redeploy. Vercel Hobby supports project environment variables; a Pro plan is not needed.

Generate a signing secret locally with `openssl rand -base64 32`. Never put either secret in `content.js`, browser code, or a commit. [`.env.example`](./.env.example) lists the required names. GitHub Pages can still host the static files, but it cannot run these API routes or connect to Neon.

The API uses a signed, HTTP-only cookie to associate data with the same browser; it does not provide sign-in or cross-device syncing. The passphrase is a playful interaction, not security: its value is part of the client-side JavaScript and should not be used to protect private information.

## Project files

```text
index.html    Page structure and accessible controls
styles.css    Responsive layout, visual design, and animations
content.js    Editable letters, poems, music entries, captions, and secret word
script.js     Page interactions, gallery, dialogs, canvas sky, and navigation
images/       The original photographs used in the gallery
api/          Vercel Functions for Neon data and AI photo captions
db/schema.sql Neon tables required by the API
```

## Personalize the words and photographs

Edit the `SITE_CONTENT` object in `content.js`:

- `letter` controls the letter greeting, paragraphs, and handwritten-style signature.
- `poems` contains the poetry cards and their reading pages. Each poem has an `id`, title, subtitle, and stanzas; keep IDs stable so saved favourites stay associated with the right poem.
- `adoreLetter` controls the personal “Things I adore about you” letter.
- `musicRooms` controls the music-room collections, editable song-title entries, and official Spotify artist embeds. Keep each `spotifyArtistId` set to the artist's Spotify ID. Song links open Spotify search results in a new tab; the embedded player plays when the visitor presses play. Full playback depends on Spotify account/region and browser encrypted-media support; Spotify may offer only previews otherwise. Spotify provides the playback controls and stereo stream; this page does not host songs, lyrics, or album art, and players never autoplay.
- `finalExperience` controls the closing message and signature.
- `openWhen` contains the six card titles, descriptions, symbols, and messages.
- `gallery` lists each image's relative path, alt text, and editable caption. Keep the existing photo files in `images/`; to add or replace a photograph, update the matching gallery entry and use its relative path.
- `skyMessages` controls the messages shown when a star is added.
- `secretPassphrase`, `secretHint`, and `finalLetter` customize the final surprise.
- `musicSource` is empty by default. It controls the existing optional ambient-sound toggle; to enable it, add a local audio file you have permission to use and set its relative path. It starts off and never autoplays.
- `photoAgentPrompt` gives Gemini optional caption-writing guidance. The browser previews the original image locally, compresses it, and sends it for captioning only after the visitor presses **Generate a caption**.

Poem favourites and sky-star positions sync to Neon and are also kept in LocalStorage as a fallback. Captions are generated with Gemini and saved in Neon; uploaded images are not stored by this app. Each browser gets its own anonymous data record. The caption API limits each browser cookie to 10 requests per 24 hours. The poetry copy button requires browser clipboard permission; if that is unavailable, the poem can still be selected and copied manually.

### Connect the AI photo studio

The photo studio generates captions; it does not edit or upload images to storage. The server-side Vercel Function sends a compressed image to Gemini and stores only the caption in Neon. To enable it, add `GEMINI_API_KEY` to the Vercel project's Production environment variables. The Gemini free tier has usage limits and may use submitted content to improve Google products, so don't upload sensitive photos. Read Google's [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing) and [data terms](https://ai.google.dev/gemini-api/terms) before enabling it.

Keep provider keys in server-side environment variables, never in `content.js`. The browser converts photos to a smaller JPEG before sending them to the same-origin API; it accepts JPG, PNG, WebP, or HEIC up to 10 MB and displays a local preview.

Google Fonts are requested for Playfair Display, DM Sans, and Caveat; the site falls back to system fonts if they are unavailable. No music file or additional third-party library is included.
