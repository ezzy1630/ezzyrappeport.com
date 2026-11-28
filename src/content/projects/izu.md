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
  - src: "../../assets/projects/izu/land-excerpt.png"
    alt: "Terminal excerpt: izu refuses to land the agent's change because its check failed on the merged code, and izu log main still shows Add banner; after the change is redone on the latest main, the same land command reports Landed main"
    caption: "Excerpt of real output from izu (commit 1c2b328). First, a land is blocked because the check failed on the merged code, so main stays at Add banner. Then, redone on the latest main, the same check passes and it lands. ⋮ marks skipped lines; long lines wrap."
draftBody: true
---

When people and coding agents edit one repository at the same time, Git leaves the hard parts to you: worktrees to set up, stashes to remember, and tests that ran on each branch but never on the code that actually lands. Two changes can each pass and still break main once they're merged.

Izu is a version-control engine written from scratch in Rust, built so that parallel work is the normal case. Every person and agent gets a private workspace, unfinished work is saved as checkpoints instead of throwaway commits, and a change lands only after its checks pass on the exact merged result. A stale, missing or failed check blocks it. The command line, a typed JSON API and an MCP server all drive the same engine, and Git import and publishing are there when you need them.
