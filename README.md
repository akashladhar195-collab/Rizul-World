# A Little World for Rizul

A romantic, single-page keepsake made with HTML, CSS, and vanilla JavaScript. It runs directly from GitHub Pages; there is no build step, backend, or package installation.

## View the site

Open `index.html` in a browser, or serve the project locally:

```sh
python3 -m http.server 4173
```

Then visit `http://localhost:4173`. You can also publish the repository with GitHub Pages:

1. Push the project to GitHub.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select the branch you want to publish and the **/(root)** folder, then save.

The site entry point and all assets are in the repository root, and all project asset references are relative paths.

## Project files

```text
index.html    Page structure and accessible controls
styles.css    Responsive layout, visual design, and animations
content.js    Editable letters, poems, music entries, captions, and secret word
script.js     Page interactions, gallery, dialogs, canvas sky, and navigation
images/       The original photographs used in the gallery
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
- `photoAgentEndpoint` is the full HTTPS URL of your deployed Vercel photo API. It is intentionally empty until the backend is ready. `photoAgentPrompt` controls the requested photo treatment. The browser only previews a selected image locally; it sends the photo after the visitor presses **Make it adorable**.

The passphrase is a playful interaction, not security: its value is part of the client-side JavaScript and should not be used to protect private information.

Poem favourites are saved in the visitor's browser with LocalStorage. The poetry copy button requires browser clipboard permission; if that is unavailable, the poem can still be selected and copied manually.

### Connect the AI photo studio

The static GitHub Pages site cannot securely hold an AI API key or edit photos by itself. Configure a Vercel serverless endpoint in `photoAgentEndpoint` after deploying it. The frontend sends a `multipart/form-data` `POST` containing `photo` (the image) and `prompt` (the requested treatment). Return JSON in this shape:

```json
{
  "caption": "A little sunshine, saved in a frame.",
  "imageUrl": "https://your-vercel-blob-url/edited-photo.webp"
}
```

Recommended setup: use a Vercel Function for the API, OpenAI's vision and image-editing APIs for the caption and gentle enhancement, Vercel Blob for the edited image, and Neon for small metadata such as the caption and Blob URL. Keep provider keys in Vercel environment variables, never in `content.js`. Configure the endpoint's CORS allowlist for the published site; validate image MIME type and size server-side, rate-limit requests, and define a retention/deletion policy. The client accepts JPG, PNG, or WebP up to 10 MB and displays a local preview before any upload.

Google Fonts are requested for Playfair Display, DM Sans, and Caveat; the site falls back to system fonts if they are unavailable. No music file or additional third-party library is included.
