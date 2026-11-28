---
name: "Dish Watch"
oneLiner: "My roommates kept leaving dishes in the sink, so I put a camera on it, trained an AI model, and built a whole system to catch them."
tier: room
order: 5
stage: in-use
since: 2026-10-17
sprite: dishwatch
role: "Solo"
status: "Running in my kitchen."
stack: ["Python", "NVIDIA Jetson", "CUDA", "SQLite", "Tailscale"]
links:
  - { label: "GitHub", href: "https://github.com/ezzy1630/WashDishes" }
icon: "../../assets/projects/dishwatch/icon.png"
images:
  - src: "../../assets/projects/dishwatch/camera-frame.jpg"
    alt: "The real kitchen camera frame with detection boxes around cups, bowls and plates"
    caption: "The real camera, with what the model sees."
todo: ["A striking surveillance-style (\"Palantir-like\") hero image built from a real camera frame"]
---

Everything runs locally on a Jetson next to the sink. It learns whose dishes are whose from visits housemates have named, and a person confirms before anyone gets blamed.
