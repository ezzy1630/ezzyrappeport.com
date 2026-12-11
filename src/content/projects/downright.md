---
name: "Downright"
oneLiner: "A native Mac app for reading and editing Markdown. Free and open source."
tier: room
order: 1
stage: shipped
since: 2026-08-01
sprite: downright
role: "Solo creator"
stack: ["Swift", "AppKit", "TextKit 2", "Quick Look", "Sparkle"]
facts:
  - { label: "GitHub stars", value: "95" }
  - { label: "Downloads", value: "6.7K+" }
  - { label: "Releases", value: "37" }
links:
  - { label: "downright.cc", href: "https://downright.cc" }
  - { label: "GitHub", href: "https://github.com/ezzy1630/Downright" }
icon: "../../assets/projects/downright/icon.png"
images:
  - src: "../../assets/projects/downright/launch-film.jpg"
    alt: "Downright's launch film: a Markdown plan open in Downright on a MacBook, under the words Same file. Beautifully rendered."
    caption: "The launch film. 33 seconds, with sound."
    video: "https://downright.cc/assets/downright-launch-film.mp4"
  - src: "../../assets/projects/downright/document.webp"
    alt: "Downright on macOS with its test document open: headings, math, a table, a callout, highlighted code and a Mermaid diagram"
    caption: "The real app, in the Warm Dark theme, showing the document I test rendering with."
draftBody: false
---

## Your agent writes Markdown. Stop reading it raw.

Plans, reports, READMEs: coding agents hand you Markdown all day. Downright opens those files like real Mac documents. When an agent changes one, the edit lands while you read and you keep your place. If you have edits of your own that aren't saved, it never replaces them without asking.

<!-- image 1 -->

## Native all the way down

There's no web view in it. The editor is built on AppKit and TextKit 2, and it draws math, Mermaid diagrams, tables and callouts itself. Finder shows a thumbnail of every Markdown file, and the space bar opens one in Quick Look. It never rewrites the bytes of your file behind your back.

<!-- image 2 -->

## Easy to get around

Tabs run down the side, each with a tiny picture of its document. Links can open a file at an exact line, and a swipe takes you between the document and its source.

Downright is listed in Awesome Mac and other curated lists, and it ships signed, notarized updates through Sparkle.
