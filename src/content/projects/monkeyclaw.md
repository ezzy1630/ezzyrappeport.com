---
name: "MonkeyClaw"
oneLiner: "Winner of the NVIDIA × ASUS Hackathon. MonkeyClaw is an autonomous security agent that attacks AI systems, fixes what it breaks, and proves the fix works."
tier: room
order: 3
since: 2026-05-14
sprite: monkeyclaw
role: "Team project"
status: "1st place, NVIDIA × ASUS Hackathon at UC Santa Cruz, May 2026."
credits: ["Justin Lee", "George Gong"]
stack: ["Python", "FastAPI", "SQLite", "NVIDIA Nemotron", "MCP"]
facts:
  - { label: "Result", value: "1st place" }
links:
  - { label: "GitHub", href: "https://github.com/justin06lee/monkeyclaw" }
icon: "../../assets/projects/monkeyclaw/logo.png"
images:
  - src: "../../assets/projects/monkeyclaw/architecture.svg"
    alt: "MonkeyClaw architecture: attack, judge, reproduce, patch and verify stages"
todo: ["Hackathon win photo (Ezzy: probably on his LinkedIn)"]
---

It runs a loop with no human in it: attack, judge the finding, reproduce it, patch it, then check that the defense actually fired an alert. A fix only counts if something noticed the attack.
