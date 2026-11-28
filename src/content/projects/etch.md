---
name: "Etch"
oneLiner: "AI agents that design computer chips. Under the hood: evolutionary search over designs, SMT-solver proofs that hunt for counterexamples, real sky130 synthesis and electromigration physics, all ranked correctness first."
tier: room
order: 7
stage: prototype
since: 2026-06-05
sprite: etch
role: "Team project"
credits: ["Justin Lee", "George Gong"]
stack: ["Python", "FastAPI", "React", "Electron", "Yosys", "SymbiYosys", "Z3"]
links:
  - { label: "GitHub", href: "https://github.com/ezzy1630/Etch" }
icon: "../../assets/projects/etch/icon.png"
images:
  - src: "../../assets/projects/etch/intent-ui.webp"
    alt: "Etch workbench turning a plain-English hardware request into a design spec"
  - src: "../../assets/projects/etch/correctness-ranking.webp"
    alt: "Etch ranking candidate designs by correctness before area"
draftBody: false
---

A design that fails simulation or formal verification can't win on area or timing. Every run keeps the commands, logs, counterexamples and a proof dossier, so you can see why a design was trusted or thrown out.
