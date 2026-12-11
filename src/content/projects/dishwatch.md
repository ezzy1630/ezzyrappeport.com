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
  - src: "../../assets/projects/dishwatch/live-view.webp"
    alt: "Dish Watch's Live view: a real kitchen camera frame of the sink and dish racks, with the kitchen areas outlined, the detected bowl, pans and cup labeled, and a footer reading 6 dishes still out, oldest first seen 2d 22h ago"
    caption: "Dish Watch's Live view around a real kitchen camera frame from Saturday, Nov 28, 9:34 AM, digitally tidied: a baking tray, the pans in the sink and a blender jar were removed. The detections and the still-out count are what Dish Watch logged at that moment; the areas are the ones it uses now. Two of the six dishes it counted are spice jars."
draftBody: false
---

## How it catches you

1. **It sees the dish.** The camera watches the sink and the counter around it.
2. **The clock starts.** You get two hours.
3. **It works out whose it is.** It learns from visits housemates have already named.
4. **Someone confirms.** Nobody gets blamed until a person says so.

<!-- image 1 -->

## The weekly league

Late dishes score points. At the end of the week, whoever has the most is up for kitchen duty.

## It never leaves the kitchen

Everything runs locally on a Jetson next to the sink: the camera, the model and every picture. No footage leaves the house.
