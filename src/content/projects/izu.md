---
name: "Izu"
oneLiner: "Version control in Rust, built for people and coding agents working in parallel."
tier: also
order: 6
stage: in-development
since: 2026-10-04
role: "Solo"
status: "Unreleased 0.1.0 development build."
stack: ["Rust", "MCP", "Python"]
facts:
  - { label: "Engine", value: "From scratch, in Rust" }
  - { label: "Tests", value: "449 passing" }
links:
  - { label: "GitHub", href: "https://github.com/ezzy1630/Izu" }
images:
  - src: "../../assets/projects/izu/blocked-land.png"
    alt: "Terminal session: an agent renames hello to greet in its own izu workspace while a new file on main still calls hello; izu runs the check on the merged result, the check fails, and main stays at Add banner"
    caption: "The agent renames hello to greet in its own workspace while I add a file on main that still calls hello. Each side passes on its own. izu checks the merged result, the check fails, and main doesn't move. Real output from izu (commit 1c2b328), shown in a terminal frame; the agent is a scripted sed edit."
  - src: "../../assets/projects/izu/checked-land.png"
    alt: "Terminal session: the rename is redone on the latest main in a new private change, the check passes on the merged candidate, and izu reports Landed main"
    caption: "Redone on the latest main, the same check passes on the merged result and izu lands it. Real output from izu (commit 1c2b328), shown in a terminal frame."
draftBody: true
---

When people and coding agents edit one repository at the same time, Git leaves the hard parts to you: worktrees to set up, stashes to remember, and tests that ran on each branch but never on the code that actually lands. Two changes can each pass and still break main once they're merged.

Izu is a version-control engine written from scratch in Rust, built so that parallel work is the normal case. Every person and agent gets a private workspace, unfinished work is saved as checkpoints instead of throwaway commits, and a change lands only after its checks pass on the exact merged result. A stale, missing or failed check blocks it. The command line, a typed JSON API and an MCP server all drive the same engine, and Git import and publishing are there when you need them.
