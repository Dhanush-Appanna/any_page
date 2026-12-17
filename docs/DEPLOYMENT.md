# Publishing AnyPage

AnyPage is a static website plus three small API routes (`/api/analyze`, `/api/ask`, `/api/health`). You can host everything in one place (Netlify, Vercel or your own server), or put the website on GitHub Pages and only the API on one of the others.

| | Vercel | Any server with Node 20.12+ |
|---|---|---|
| Good for | A public site with little effort | A school server, a VPS, Render, Railway, Fly.io, a spare PC |
| How | Import the project, set environment variables | `npm run build && npm run build:server && npm start` |
| Tested here | Config written and checked by a test; **not deployed from this machine** | Run, probed and tested here (see "What has been checked") |

## 1. Settings

Set these as environment variables on your host (or in a `.env` file for `npm start`). Only the first is needed for the AI.

| Name | Needed | What it does |
|---|---|---|
| `GEMINI_API_KEY` | For photos and questions | Your Google AI Studio key. Never put it in client code. It stays on the server. |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.5-flash`. |
| `SITE_URL` | Recommended | Public address, e.g. `https://anypage.example.org`. Used for the sitemap, canonical links and the social-share card. Vercel, Netlify and Render provide one automatically. |
| `VITE_CONTACT_EMAIL` | Recommended | Shown in the footer and on the privacy, terms and accessibility pages. Without it the pages tell people to ask whoever gave them the link. |
| `VITE_OPERATOR_NAME` | Recommended | Named in the privacy policy and terms. |
| `PORT`, `HOST` | No | For `npm start`. Defaults: 8080 on all interfaces. |
| `TRUST_PROXY=1` | Behind a proxy | Count visitors by `X-Forwarded-For`. Leave it off when the server faces the internet directly, otherwise the header can be faked. |

`SITE_URL` and the `VITE_` settings are read **when the site is built**, so rebuild after changing them.

## 2. Vercel

1. Put the project in a Git repository and push it to GitHub, GitLab or Bitbucket.
2. In Vercel choose **Add New > Project**, import the repository, and keep the detected settings (`vercel.json` already sets the build command, output folder, page addresses, security headers, caching and a 60 second limit for the AI functions).
3. Add the environment variables above, then deploy.
4. Open `/api/health`. You should see `{"ok":true,"ai":true}`.

Notes: unknown addresses show the app's "page not found" page with a real 404 status (Vercel serves the generated `404.html`). Vercel's request limit is 4.5 MB, so the API refuses photos larger than that with a clear message (the app already shrinks photos to about 1600 px first).

## GitHub Pages

1. In the repository: **Settings > Pages > Build and deployment > Source: GitHub Actions**. (Only the owner sees this. On a free GitHub plan the repository must be public.)
2. Push to `main`. The workflow tests, builds and publishes to `https://<owner>.github.io/<repository>/`.

That gives a complete site without AI. The app says plainly that reading new photos is switched off and opens on the lessons.

**To switch photo reading on:**

1. Deploy this same repository to Netlify or Vercel with `GEMINI_API_KEY` set there, plus `ALLOWED_ORIGINS=https://<owner>.github.io` (no path at the end).
2. Open `https://<that address>/api/health`. You should see `{"ok":true,"ai":true}`.
3. On GitHub: **Settings > Secrets and variables > Actions > Variables**, add `VITE_API_URL` = `https://<that address>`.
4. Run the workflow again (**Actions > Test and publish to GitHub Pages > Run workflow**).

Never put the Gemini key in a GitHub variable or in the site: everything on GitHub Pages can be read by anyone. `ALLOWED_ORIGINS` stops other websites using the API from a browser, but it is not a login, so also set a quota in your Google account.

GitHub Pages cannot send security headers. The build adds the content security policy as a tag instead; the other headers apply only on the other hosts.

## 3. Your own server

```bash
npm install
npm run build          # the website, into dist/
npm run build:server   # the server, into dist-server/start.js (one self-contained file)
npm start              # http://localhost:8080
```

`npm start` serves the site and the API, compresses text with Brotli or gzip, sets caching, answers unknown addresses with a 404, and shuts down cleanly on SIGTERM. To run it for the public, put it behind something that provides **HTTPS** (Caddy, nginx, a platform's built-in TLS) and set `TRUST_PROXY=1`. Browsers only allow the camera and microphone on `https://` addresses and on `localhost`, so plain `http://` over a network will not let students take photos.

## 4. Before you tell anyone about it

- [ ] **Contact and operator.** Set `VITE_CONTACT_EMAIL` and `VITE_OPERATOR_NAME`, then rebuild.
- [ ] **Privacy and terms.** The policy describes exactly what the code does, but it is a plain-language summary and not legal advice. Have someone responsible for your school or organisation read it against your local data-protection rules, especially because the users are children.
- [ ] **Which Gemini tier.** On Google's free tier, inputs can be used to improve Google's products. For real students, use a paid tier or a plan whose terms you have checked, and say which in the policy.
- [ ] **Teacher review of the lessons.** They are original notes, not NCERT text, and have not been reviewed by a curriculum authority.
- [ ] **Real devices.** Try it on the phones students will use: camera, voice input, reading aloud (is a Hindi voice installed?), and install-to-home-screen.
- [ ] **Quota and cost.** The AI allowance is shared by everyone who uses the site. Set a spending or quota alert in your Google account. The built-in limit is 8 photos and 20 questions per visitor per minute, kept in memory per server instance, so on Vercel it is a courtesy and not a hard cap.
- [ ] **Accessibility with real users.** Automated checks pass, but nothing replaces students and teachers who use these tools every day. See `/accessibility` for what has and has not been tested.

## 5. What has been checked

Checked on this machine:
- 381 automated tests, including the production server (pages, 404s, redirects, security headers, caching, compression, path traversal, API errors, rate limiting) and a check that `vercel.json` matches the server's headers and page list.
- The production build running under the strict Content-Security-Policy: pages, a lesson in every mode, deep links, and the hand-tracking engine starting (WebAssembly) with no policy violations.
- A real photo analysed end to end through the production server.
- Automated accessibility checks (axe-core, WCAG 2.2 AA rules plus best practice) on every page and the main app screens, in normal and Calm mode, with no failures. Axe cannot judge text over gradients, so those few places were checked by hand.
- Keyboard use of the site (skip link, focus order, menu with Escape).

- The GitHub Pages build, on a local server that behaves like GitHub Pages: every page, all 15 lessons in all four modes, all nine profiles, offline use after the first visit, 150% text on a small phone, and axe-core on each screen.

**Not** checked here, so check them yourself:
- A real Vercel or Netlify deployment, and the site on GitHub Pages talking to an API on another address.
- "Install app" on a real phone.
- The camera, microphone, voice input and sign recognition on a real device.
- Screen readers (NVDA, JAWS, VoiceOver, TalkBack).
- Social-share previews (they need a public address) and search-engine indexing.

## 6. Regenerating icons

The icons and the share image come from the logo in `scripts/make-assets.mjs`. If you change the logo, run `npm run assets`.
