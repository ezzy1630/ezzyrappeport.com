---
name: "Izu"
oneLiner: "Run a swarm of agents on one repo without breaking main. Izu is version control written from scratch in Rust: every agent gets its own workspace, and a change lands only after its checks pass on the exact code being merged."
tier: room
sprite: izu
order: 6
stage: in-development
since: 2026-10-04
role: "Solo"
stack: ["Rust", "MCP", "Python"]
facts:
  - { label: "Engine", value: "From scratch, in Rust" }
  - { label: "Tests", value: "449 passing" }
links:
  - { label: "GitHub", href: "https://github.com/ezzy1630/Izu" }
images:
  - src: "../../assets/projects/izu/land-excerpt.png"
    alt: "Terminal excerpt: izu refuses to land the agent's change because its check failed on the merged code, and izu log main still shows Add banner; after the change is redone on the latest main, the same land command reports Landed main"
    caption: "Excerpt of real output from izu (commit 1c2b328). First, a land is blocked because the check failed on the merged code, so main stays at Add banner. Then, redone on the latest main, the same check passes and it lands. Vertical dots mark skipped lines; long lines wrap."
draftBody: false
---

## What it is

Git wasn't made for ten AI agents editing the same code at once. Izu is. It's version control I wrote from scratch, where every agent gets its own copy to work in, and nothing joins the main code until it's been tested together with everything already there.

## Two good changes can still break main

When many agents edit one repository at the same time, Git leaves the hard parts to you: worktrees to set up, stashes to remember, and tests that ran on each branch but never on the code that actually lands. Two changes can each pass and still break main once they're merged.

## Nothing lands unchecked

In Izu, parallel work is the normal case. Unfinished work is saved as checkpoints instead of throwaway commits, and a change lands only after its checks pass on the exact merged result. A stale, missing or failed check blocks it.

<!-- image 1 -->

## What changes from Git

| | With Git | With Izu |
| --- | --- | --- |
| Working in parallel | A worktree per agent, set up by hand | Every agent gets a private workspace |
| Unfinished work | Stash it or commit it | Saved as a checkpoint |
| Before merging | Tests ran on the branch | Checks run on the merged result |
| Reworking a change | It becomes a new commit | It stays the same change |

The command line, a typed JSON API and an MCP server all drive the same engine, and Git import and publishing are there when you need them.
