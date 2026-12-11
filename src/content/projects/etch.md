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
  - src: "../../assets/projects/etch/start.webp"
    alt: "Etch asking What should we build, with a request typed in: Design a synchronous FIFO with 8-bit data, depth 16, ready/valid-style ports, overflow/underflow protection, and a preference for small area"
    caption: "A run starts with a sentence. This is the one behind the results below."
draftBody: false
---

## What it is

You describe a chip in plain English. AI agents come back with several designs for it, and Etch tries to break every one. A design that gets anything wrong is out, however small or fast it is.

Then it shows its work. Every run keeps the commands, the logs and the proof, so you can see why a design won or got thrown out.

<!-- image 1 -->

## One real run

We asked for a FIFO, a small queue that holds 16 bytes. Design B has a bug we planted, to see if Etch would catch it.

| Design | Simulation | Proof | Size | |
| --- | --- | --- | --- | --- |
| A | Passed | Proven | 5,485 µm² | **Wins** |
| B | Failed | Failed | 5,522 µm² | Out |
| C | Passed | Proven | 5,607 µm² | Too big |

Etch caught it on the first clock cycle. B is smaller than C, but that doesn't matter once it's wrong. The whole bug is one missing check: B will hand you data when the queue is empty.

```diff
- if (rd_valid && rd_ready) begin
+ if (rd_ready) begin
```

Sizes are estimates from synthesis with the open sky130 process, before layout.
