# AnyPage

![AnyPage: any page, your way](public/og-image.png)

**Live site:** https://dhanush-appanna.github.io/any_page/ (published from `main` by GitHub Actions)

Point your phone at any study material and get it in the form you can use.

One photo becomes one structured **Page Model**; four **lenses** present it four ways:

| Lens | For | What it does |
|---|---|---|
| 🔊 **Listen** | Blind / low-vision | Framing coach beeps and speaks you into a good photo and auto-captures. Reads the page aloud in order, narrates diagrams ("grass → grasshopper → frog → snake") with stereo-panned tones, answers voice questions ("what eats the frog?"). Gestures: hold = ask, swipe = next/back, double-tap = pause. |
| 👁️ **Read** | Deaf / hard of hearing | Clean text, tappable key terms, 3-point summary, auto-drawn concept map, "simple words" mode, **Live class** (only what's new on the board). Every alert is a screen flash + banner + vibration, never sound-only. |
| 👆 **Tap** | Limb difference / motor | Page becomes a quiz: 2×2 giant tiles, wide gutters, answer by tap, voice ("B", "the snake") or switch scanning (Space = next, Enter = choose). No timers, no drags, wrong answers get a hint, never a "fail". |
| 🎯 **Focus** | ADHD, dyslexia, autism, learning & intellectual differences | The page becomes small steps, one at a time, with a progress bar and a tick-off checklist (homework breakdown). **Read to me** highlights each word as it is spoken. **Another way** and **Main point** re-explain a step. Key words get emoji pills. Reading aids: easy font, moving reading line, background tints, text size. **Easy read** = one short sentence per step. Optional focus sprint (5/10/15 min) that only suggests a break. Finish, then jump to the quiz. |

**Built from research.** See [docs/neurodivergent-research.md](docs/neurodivergent-research.md) for the sources, what overwhelms ADHD and autistic students, the tensions we had to design around, and honest limits. Highlights:
- **Start small** (ADHD task initiation): before step 1 choose *just one step*, *two minutes* or *all of it*, then a no-pressure check-in. **Resume where you left off** with a "welcome back".
- **Explain idioms and metaphors** (autism, literal language): non-literal phrases are underlined with a plain meaning. Gemini finds them on new pages.
- **Explain with my interest** (strengths-based): a student-chosen topic used for comparisons, never as a reward.
- **Neutral feedback**, no points, streaks or praise-for-compliance; **skip any quiz question**; a **"what to expect"** card before the quiz; waits that explain themselves and can be stopped.
- **Time display is a choice** (quiet bar, numbers or hidden), because visible time helps time-blindness but countdowns worry many students; **screen dimming**; **movement ideas** on breaks; a **quick self-check** at the end.
- **"Too much?"** opens on a quiet screen that asks for nothing, as meltdown/shutdown guidance advises, and only then offers options.

**Predictability and overwhelm support (Focus, plus the top bar everywhere):**
- A **visual schedule** of every step (Read, Picture, List), with ticks for finished steps, tap-to-jump, a time estimate, and a plain **"Next: ..."** preview so nothing is a surprise. Turn it off in Settings > Focus mode > *Show what comes next*.
- A **"Too much?"** button on every screen. It never judges: it shows just the one thing on screen, can **make everything simpler** (calm look, no sounds, simple words, one sentence per step) and **put your settings back**, offers a slow **breathing guide** (words and numbers, circle stays still in Calm mode), can **skip the step**, or simply return. It reminds students to tell a trusted adult if they feel upset or unsafe. It is not therapy and makes no clinical claims.

**🌿 Calm mode** (button in the top bar, works in every lens): softer colours, no animation, no flashes, no chimes.

**More supports (ADHD, autism, anxiety, low energy, tics and tremor):**
- **How are you right now?** An optional check-in before a page (ready, tired, worried, restless, upset, "I don't know"). The page adapts: smaller steps, a full "what will happen", a movement idea, or permission to stop. Never saved.
- **Park a thought:** write down a distraction or worry and see it again at the end of the page.
- **About me card:** a student-made "how to help me" card for teachers, shown on screen or printed.
- **5-4-3-2-1 grounding** in "Too much?", with an alternative for every sense.
- **Steady taps:** pick an answer, then Check. A quick second press of Done is ignored.
- A ninth profile, **Anxiety or worry**.

## Lessons for Indian schools

A built-in library of **15 ready-made lessons across 13 subjects** (Mathematics, Physics, Chemistry, Biology, Environmental Studies, History, Geography, Civics, Economics, English, Hindi, Computer Science, Health and Nutrition), from Class 5 to Class 9. Open it from **Browse lessons** on the capture screen, or from the website. Search, or filter by subject and level.

Every lesson is turned into the same page model a camera photo produces, so it works in **all four modes** (read aloud, simple words, step-by-step Focus, quiz with big buttons), with a diagram, key words with emoji, a three-point summary, five quiz questions, offline voice answers, and idiom explanations where the text has idioms. Progress is remembered per lesson. The Hindi lesson is written in Devanagari and read in a Hindi voice; maths symbols are spoken as words ("5/8" as "5 by 8", "÷" as "divided by").

**Content note:** these are *original study notes* written for AnyPage on topics commonly taught in CBSE and NCERT-style syllabi. They are **not** NCERT text (which is copyrighted) and **not** official textbooks. A teacher should check them before students rely on them. To add a lesson, write one in `src/lessons/data/` (see `src/lessons/build.ts` for the format); `tests/lessons.test.ts` checks every lesson automatically (quiz answers, figures, languages, facts).

## Who it is for: profiles and settings

On first opening, **Who is AnyPage for?** lists nine labelled profiles: Blind or low vision, Deaf or hard of hearing, Non-speaking or speech difficulty, Limb difference or motor needs, ADHD, Dyslexia, Autism or sensory sensitivity, Learning or intellectual disability, and Anxiety or worry. Each picks the right mode and applies the settings that usually help (for example Dyslexia turns on the easy font, wide spacing, reading line and a cream background). Switching profile replaces the previous preset; nothing stacks up.

**Settings** (top bar, every screen) has about 26 controls in nine groups: profile; display (text size, spacing, easy font, high contrast, background tint, button size); motion, sound and vibration (Calm mode); reading aloud (language, voice, speed, auto-read, read-along); input (voice on/off, sign hold time, sign sensitivity); quiz (tries, hints); Focus (sentences per step, Easy Read, reading line, key-word pictures, auto sprint); Read; and data (clear saved pages, reset).

We say "non-speaking" rather than older offensive terms for students who do not speak.

## 🤟 Sign language (ASL fingerspelling)

Built by integrating an existing open-source project rather than from scratch:
[prabhnoorsinngh/sign-language-translator](https://github.com/prabhnoorsinngh/sign-language-translator) (trained ASL alphabet model + landmark preprocessing) running on Google's MediaPipe hand tracking. Credits in `THIRD_PARTY_NOTICES.md`.

- **How to get to it:** the **Sign** button at the top of every screen, the **Sign language** card on the capture screen, **Open sign language** on the first page, or **Try sign language** on the website. With no page open it is a sign-to-text-and-speech tool with quick phrases for non-speaking students; with a page open you can also ask questions about it.
- **Read lens → Sign to ask:** fingerspell a question with one hand; it appears as text, gets a written answer from the page (or say it aloud for a hearing teacher/classmate).
- **Tap lens → 🤟 Sign the answer:** sign A, B, C or D to answer a quiz question (recognition is restricted to those letters, which makes it much more reliable).
- Runs in the browser; the camera video never leaves the device. Hold a letter steady (~1 s) until the bar fills. First use needs internet once to fetch Google's hand model (then cached).
- **Limits:** static letters only (J and Z need motion) and not word-level signs. Recognition of real signers is untested here, so try it in good light with one hand in view and tune `hold` / `minConfidence` in `src/sign/`.

## Run it

```bash
npm install
cp .env.example .env      # then put your free key from https://aistudio.google.com/apikey in GEMINI_API_KEY
npm run dev               # http://localhost:5173  (also reachable from your phone on the same Wi-Fi)
npm test                  # automated tests
```

- **No key?** Everything still works on the bundled demo page and the built-in lessons, including offline voice Q&A for the headline questions.
- The key stays on the server: `/api/analyze`, `/api/ask` and `/api/health` are served by Vite in dev, by `api/*.ts` on Vercel, and by the built-in server for `npm start`. `GEMINI_MODEL` lets you switch models if a free-tier model name or quota changes.
- Phone camera needs HTTPS (or `localhost`).
- Best in Chrome/Android: iOS Safari has limited speech recognition (typed questions still work).

## Publish it as a website

AnyPage is a complete website: a home page, the app at `/app`, and Privacy, Terms, Accessibility and Credits pages, with real addresses, a mobile menu, an installable app icon, search and social-sharing tags, security headers and a friendly 404.

```bash
npm run build && npm run build:server && npm start    # production server on http://localhost:8080
```

### GitHub Pages

Every push to `main` runs the tests, builds the site and publishes it (`.github/workflows/pages.yml`). Switch it on once: **Settings > Pages > Source: GitHub Actions**.

GitHub Pages only serves files, so it cannot hold the Gemini key. The lessons, the sample page, all four modes and offline use work there as they are. To read new photos too, host the API on Netlify or Vercel and point the site at it; see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#github-pages).

```bash
npm run build:pages && npm run preview:pages   # the same build on your computer, at /any_page/
```

### Other hosts

Or deploy to Vercel (`vercel.json` is ready) or Netlify (`netlify.toml` is ready). **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** has the settings, both hosting options, a checklist to complete before real students use it, and an honest list of what has and has not been verified.

## How it's built

```
camera → framing coach (on-device) → downscale ≤1600px → /api/analyze → Gemini (JSON) → Page Model → cache (IndexedDB)
                                                                                   ├─ Listen  (src/lenses/listen)
                                                                                   ├─ Read    (src/lenses/read)
                                                                                   └─ Tap     (src/lenses/tap)
```
- `src/core/pageModel.ts` – forgiving zod schema; the contract between AI and lenses.
- `server/gemini.ts` – prompts, Gemini calls, retry/back-off and timeouts, plain-language errors (upstream details only go to the log), per-visitor rate limit.
- `server/node.ts`, `server/start.ts` – the zero-dependency production server (`npm start`). `server/headers.ts` is the single source for security headers and caching; `vercel.json` repeats them and a test keeps the two in step.
- `src/site/` – the website: path router (`routes.ts`, `router.tsx`), shared header and footer, home page, policy pages, page titles and search tags. The app (`src/AppView.tsx`) is a separate download, so the home page stays light.
- `src/capture/framingCoach.ts` – Otsu paper detection, edge "cut-off" detection, sharpness, steady-frame auto-capture.
- `src/shared/commands.ts` – voice command + spoken-answer grammar.
- Same photo + language is served from the local cache, so it never spends API quota twice.

## 3-minute demo script

1. **Hook** – hold up the printed `public/demo/foodchain.svg`. "To a blind student this is just a picture."
2. **Listen** – eyes closed / blindfolded volunteer. The coach guides the phone, auto-captures, reads the page, narrates the diagram, then *hold and ask*: "What eats the frog?" → "The snake."
3. **Read** – muted phone: key terms, the concept map drawing itself, *Simple words*, a flash alert instead of a chime. Live class: snap the board twice, only new lines appear.
4. **Tap** – quiz with an elbow/fist, then by voice, then Space/Enter switch scanning.
5. **Close** – "One photo, three students." Show the Page Model JSON as the single source.

Stage insurance: the demo page and its Q&A work with no network and no API key.

## Honest notes

- **Privacy:** on Google's *free* Gemini tier, inputs may be used to improve Google products. Fine for textbook pages in a school project (the app says so); use a paid tier before real-student deployment. No accounts; nothing stored server-side.
- **AI can be wrong** about diagrams and math. Pages carry `warnings`, figures carry `confidence`, and the tutor is told to say "I'm not certain" rather than guess. Test with real pages before trusting it.
- The framing-coach thresholds (`SHARP_MIN`, `EDGE_COVER`) were tuned on synthetic frames; tune them on your phone's camera. If a camera never reports "sharp", auto-capture accepts steady footage after ~6 s so nobody gets stuck.
- Involve blind, deaf and motor-impaired students and their teachers early; this repo is a prototype, not a validated assistive device.
