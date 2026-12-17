# Third-party notices

## ASL fingerspelling model (`public/sign/model/`)

Model weights, labels and the landmark normalization / stability logic used in `src/sign/` come from
**prabhnoorsinngh/sign-language-translator** — https://github.com/prabhnoorsinngh/sign-language-translator
(MIT License per that project's README; the repository contains no separate LICENSE file).

Trained by the upstream author on the Kaggle "ASL Alphabet" dataset (A-Z, `del`, `space`).
Changes in AnyPage: the network is evaluated by a small dependency-free TypeScript loader instead of TensorFlow.js
(outputs verified identical to TensorFlow.js in `tests/sign.test.ts`), hand tracking uses MediaPipe Tasks Vision,
and the hold-to-commit logic was reworked (shorter hold, configurable).

## MediaPipe Tasks Vision
`@mediapipe/tasks-vision` (Apache-2.0, Google). The hand landmarker model is fetched at runtime from
Google's `storage.googleapis.com/mediapipe-models` and cached by the service worker.

## Typefaces

Bricolage Grotesque, Inter, Atkinson Hyperlegible and Noto Sans Devanagari are used under the SIL Open Font License 1.1 (https://openfontlicense.org), installed through Fontsource.
