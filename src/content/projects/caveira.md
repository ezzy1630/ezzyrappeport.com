---
name: "Caveira"
oneLiner: "A security AI company I run with Justin Lee. Caveira is an agent on uncensored cyber models for hacking, pentesting and bug bounties, on Mac, Windows, the terminal and iPhone."
tier: room
order: 2
stage: shipped
since: 2026-09-16
sprite: caveira
role: "Co-founder, with Justin Lee"
status: "Live, with paid plans."
stack: ["Go", "Bubble Tea", "Wails", "React", "SwiftUI", "Next.js", "Turso", "Stripe"]
links:
  - { label: "caveira.app", href: "https://caveira.app" }
icon: "../../assets/projects/caveira/icon.png"
images:
  - src: "../../assets/projects/caveira/terminal-ask.png"
    alt: "The Caveira terminal app, version 0.3.20, asked to find the memory bugs in server.c. It reads the file and starts on the first bug: a 32-byte name buffer that read() fills with up to 128 bytes."
    caption: "The terminal app on a small test server written for this screenshot. It reads the file, then explains the first bug."
  - src: "../../assets/projects/caveira/terminal-findings.png"
    alt: "The end of the same Caveira run: it confirms the overflow with AddressSanitizer, lists each bug with how a client would trigger it, and offers to apply the fix. Worked for 39 seconds, 2 tool calls."
    caption: "The end of the same run. It built and ran the server with AddressSanitizer to confirm the overflow, then summed up each bug."
draftBody: false
---

One Go agent runtime sits behind a terminal app, a desktop app for Mac and Windows, and an iPhone app, with the billing site and model proxy in the same repo. Releases go out almost daily.
