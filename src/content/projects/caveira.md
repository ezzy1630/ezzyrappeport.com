---
name: "Caveira"
oneLiner: "A security AI company I run with Justin Lee. Caveira is an agent on uncensored cyber models for pentesting and bug bounties, on Mac, Windows, the terminal and iPhone."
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
  - src: "../../assets/projects/caveira/desktop.webp"
    alt: "The Caveira app on a Mac: a chat where the agent changed one line of shipping.tmpl, the four checks that now pass, and an empty project notebook beside it"
    caption: "The Mac app, after fixing the bug in the practice project it comes with. This run used a test model."
  - src: "../../assets/projects/caveira/terminal-ask.png"
    alt: "The Caveira terminal app, version 0.3.20, asked to find the memory bugs in server.c. It reads the file and starts on the first bug: a 32-byte name buffer that read() fills with up to 128 bytes."
    caption: "The terminal app on a small test server written for this screenshot. It reads the file, then explains the first bug."
  - src: "../../assets/projects/caveira/terminal-findings.png"
    alt: "The end of the same Caveira run: it confirms the overflow with AddressSanitizer, lists each bug with how a client would trigger it, and offers to apply the fix. Worked for 39 seconds, 2 tool calls."
    caption: "The end of the same run. It built and ran the server with AddressSanitizer to confirm the overflow, then summed up each bug."
draftBody: false
---

## What it is

Caveira is an AI agent for testing how secure software is. You point it at code you own. It finds the holes, shows you how each one breaks, and offers the fix.

## One agent, everywhere you work

The terminal app, the Mac and Windows app, and the iPhone app all run on one agent, written in Go. A chat you start in the terminal is there in the desktop app. The phone follows along, and when the agent wants permission to do something, you can answer from there.

<!-- image 1 -->

## It shows its work

Ask it to find a bug and it reads the code, runs what it needs to, and tells you what it could confirm. Here it got a small test server. It found two memory bugs, confirmed the overflow by building the server and running it, and offered a fix.

<!-- images 2 3 -->

## Why uncensored

Most models turn down security questions, even about your own code. The people who protect software have to think like the people who break it, so Caveira's models answer. It's for testing things you own or have permission to test.

## How it's built

One Go agent runtime sits behind the terminal, desktop and iPhone apps, with the billing site and model proxy in the same repo. Releases go out almost daily.
