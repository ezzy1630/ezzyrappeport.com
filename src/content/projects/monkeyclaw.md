---
name: "MonkeyClaw"
oneLiner: "Winner of the NVIDIA × ASUS Hackathon. MonkeyClaw is an autonomous security agent that attacks AI systems, fixes what it breaks, and proves the fix works."
tier: room
order: 3
since: 2026-05-14
sprite: monkeyclaw
role: "Team project"
status: "Won the NemoClaw track at the NVIDIA × ASUS hackathon at UC Santa Cruz, May 2026."
credits: ["Justin Lee", "George Gong"]
stack: ["Python", "FastAPI", "SQLite", "NVIDIA Nemotron", "MCP"]
facts:
  - { label: "Result", value: "1st place, NemoClaw track" }
  - { label: "Fine-tune", value: "Nemotron-3-Nano-4B, LoRA" }
  - { label: "Tests", value: "1,000+" }
links:
  - { label: "GitHub", href: "https://github.com/justin06lee/monkeyclaw" }
icon: "../../assets/projects/monkeyclaw/logo.png"
images:
  - src: "../../assets/projects/monkeyclaw/win.jpg"
    alt: "Justin Lee, Ezzy Rappeport and George Gong holding NVIDIA Jetson Orin Nano kits after winning"
    caption: "Justin Lee, me and George Gong, right after the win."
  - src: "../../assets/projects/monkeyclaw/coding.jpg"
    alt: "Ezzy typing in a terminal on a laptop in a lecture hall during the hackathon"
  - src: "../../assets/projects/monkeyclaw/team.jpg"
    alt: "Justin, Ezzy and George smiling at their laptops in a lecture hall during the hackathon"
  - src: "../../assets/projects/monkeyclaw/architecture.svg"
    alt: "MonkeyClaw architecture: attack, judge, reproduce, patch and verify stages"
---

It runs a loop with no human in it: attack, judge the finding, reproduce it, patch it, then check that the defense actually fired an alert. A blocked exploit isn't the same as a reliable defense, so a fix only counts if the attack failed and the runtime clearly noticed it.

Frontier models often refuse offensive-security work, so we trained our own attacker: a LoRA fine-tune of NVIDIA Nemotron-3-Nano-4B on 1,032 synthetic examples from MonkeyClaw's own attack pipeline. On held-out evaluations it never refused, and the live system could run the attack paths it generated.
