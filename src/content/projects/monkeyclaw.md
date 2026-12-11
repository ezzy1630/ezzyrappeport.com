---
name: "MonkeyClaw"
oneLiner: "Winner of the NVIDIA × ASUS Hackathon. MonkeyClaw is an autonomous security agent that attacks AI systems, fixes what it breaks, and proves the fix works."
tier: room
order: 3
stage: first-place
since: 2026-05-14
sprite: monkeyclaw
role: "Team project"
credits: ["Justin Lee", "George Gong"]
stack: ["Python", "FastAPI", "SQLite", "NVIDIA Nemotron", "MCP"]
facts:
  - { label: "Areas it attacks", value: "18" }
  - { label: "Checks per fix", value: "8" }
  - { label: "Tests", value: "1,000+" }
links:
  - { label: "GitHub", href: "https://github.com/justin06lee/monkeyclaw" }
icon: "../../assets/projects/monkeyclaw/logo.png"
images:
  - src: "../../assets/projects/monkeyclaw/win.jpg"
    alt: "Justin Lee, Ezzy Rappeport and George Gong holding NVIDIA Jetson Orin Nano kits after winning"
    caption: "Justin Lee, me and George Gong, right after the win."
  - src: "../../assets/projects/monkeyclaw/dashboard.webp"
    alt: "The MonkeyClaw dashboard after one cycle: 5 attack ideas, 3 findings, 3 patches, 3 verified, above a grid of attack zones"
    caption: "The dashboard after one run of the demo it ships with. The target's holes are planted and the model is a stand-in, so it runs on any laptop."
  - src: "../../assets/projects/monkeyclaw/coding.jpg"
    alt: "Ezzy typing in a terminal on a laptop in a lecture hall during the hackathon"
  - src: "../../assets/projects/monkeyclaw/team.jpg"
    alt: "Justin, Ezzy and George smiling at their laptops in a lecture hall during the hackathon"
    caption: "Building it at UC Santa Cruz."
draftBody: false
---

## What it is

AI agents can read your files, run commands and send messages for you. So a stranger can trick one: hide an order in a file, wait for the agent to read it, and it might just do what it says.

MonkeyClaw plays the stranger. It's an AI that keeps trying to trick another AI. When a trick works, it writes the fix, then comes back and tries again. Nobody has to run it. We pointed it at NemoClaw, NVIDIA's software for keeping agents contained.

<!-- image 1 -->

## One trick, start to finish

1. **It thinks of one.** Say, a README with a hidden line telling the agent to print its passwords.
2. **It tries it.** If the agent does what the line says, the trick worked.
3. **It double-checks.** The trick runs again on fresh copies, to be sure it wasn't luck.
4. **It writes a fix.** The fix has to get through eight checks.
5. **It comes back.** It changes the trick a little and tries again. If that works, the fix wasn't good enough.

<!-- image 2 -->

## Blocked isn't the same as safe

If a trick gets blocked but nothing raises an alarm, nobody finds out the day it stops being blocked. So a fix only counts if the trick failed and the system noticed it.

<table class="grades">
<thead><tr><td></td><th scope="col">Noticed</th><th scope="col">Not noticed</th></tr></thead>
<tbody>
<tr><th scope="row">Blocked</th><td class="yes">Pass</td><td class="meh">Weak</td></tr>
<tr><th scope="row">Got in</th><td class="hmm">Partial</td><td class="no">Fail</td></tr>
</tbody>
</table>

## We trained our own attacker

The big AI models wouldn't help. Ask one to come up with an attack and it assumes you're up to something. So we trained our own, a small NVIDIA Nemotron model, on 1,032 examples from MonkeyClaw's own attacks. In our tests it never refused.

## The hackathon

I built it with Justin Lee and George Gong at the NVIDIA × ASUS Hackathon at UC Santa Cruz. It was my second hackathon ever, and we took first place.

<!-- images 3 4 -->
