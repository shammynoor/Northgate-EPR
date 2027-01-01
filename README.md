# Lumen Sandbox

_Formerly Northgate EPR._

A working prototype of an AI-native GP electronic patient record (EPR) for UK general practice, with an AI scribe built into the record.

> **Demonstration only.** Every patient, clinician and organisation in this app is fictional. It is not a medical device, is not clinically assured, and must not be used with real patient data or for real clinical decisions.

## Try it

- **Online:** if GitHub Pages is turned on for this repository, open the Pages address (Settings → Pages).
- **Locally:** download `index.html` and open it in Chrome or Edge. No install or server is needed.

Click the **Lumen Sandbox** logo in the top left for a guided walkthrough of the main features.

## What's in the demo

- **Appointment book, home page and workflows** (prescriptions, results, documents, tasks), with a consistent top bar.
- **Patient record:** summary, full timeline, medication, problems and allergies, results, documents, care and recalls.
- **Consultations:** write notes manually, with SNOMED CT problem coding, multiple codes per note, examination findings recognised as coded observations, and photographs; or use the voice scribe.
- **Consultation actions:** prescriptions, blood tests, imaging, referrals, fit notes, tasks, messages and appointments, created by hand or by voice ("Create actions by voice"). They stay visible on every tab during a consultation.
- **AI assistance:** right-click a problem or medicine for an AI summary and suggestions, AI summaries on each page, and AI drafting of notes and actions.
- **About 100 fictional patients:** 50 of them (marked with `*` after the surname) have detailed, age-appropriate histories in which requests, results and consultations link up.

## Running outside Claude

The app was built as a Claude artifact. On claude.ai it uses Claude for live AI and dictation. Opened anywhere else, such as GitHub Pages or a local file:

- **Live AI needs a proxy.** Out of the box, the scribe uses pre-written demo drafts and other AI features report that AI isn't available. To turn on live AI, set up the small Supabase function described in [SETUP-AI.md](SETUP-AI.md) and put its address in `config.js`. Viewers then enter a demo passcode.
- **Dictation uses the browser's speech recognition.** This works in Chrome or Edge after you allow the microphone.
- **Changes are saved only in your own browser** (local storage). The data resets per browser.

## About the code

`index.html` is the built single-file app (React, bundled and minified), not the original readable source. It is suitable for demos but not for development. A production EPR would need a proper codebase, NHS integrations, clinical safety assurance (DCB0129) and the rest of the NHS assurance process.
