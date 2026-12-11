---
name: "Kutta"
oneLiner: "A CFD solver for car aerodynamics, written from the first equation up: hand-written GPU kernels, algebraic multigrid, research-grade turbulence physics and its own mesher, built to go head to head with Ansys Fluent."
tier: room
order: 4
stage: in-development
since: 2026-10-29
sprite: kutta
role: "Solo"
stack: ["C++20", "CUDA", "Metal", "Qt 6"]
links:
  - { label: "GitHub", href: "https://github.com/ezzy1630/Kutta" }
icon: "../../assets/projects/kutta/icon.png"
images:
  - src: "../../assets/projects/kutta/fsae-run.png"
    alt: "Kutta workbench showing pressure-coefficient contours on a Formula Student car after 1,600 iterations"
    caption: "A test model of a Formula Student car in the Kutta workbench, 1,600 iterations."
  - src: "../../assets/projects/kutta/windsor-run.png"
    alt: "Kutta workbench showing the pressure field around the Windsor body"
    caption: "The Windsor body, a standard automotive test shape."
draftBody: false
---

## What it is

Kutta is a wind tunnel made of math. Give it a car and a wind speed, and it works out the air around it: where it pushes, where it pulls, and how much drag and downforce that adds up to.

<!-- image 1 -->

## What's inside

It reads the same Fluent cases engineers already use, runs the k-ω SST turbulence model, meshes straight from CAD with rotating wheels and a rolling road, and has its own desktop workbench. One set of kernels runs on CUDA, Metal and a CPU reference.

## How close it is

The goal is to match Fluent within 1 to 2% on drag and downforce, much faster, on one graphics card. Here's how it does against real measurements:

| Test | Kutta is off by |
| --- | --- |
| Rotating shaft, against the exact answer | 0.12% |
| S1223 wing, lift in a wind tunnel | 5.0% too high |
| S1223 wing, drag in a wind tunnel | 22.7% too high |
| Windsor body, drag in a wind tunnel | 19.0% too low |
| Windsor body, downforce in a wind tunnel | 3.6× too much |

The Windsor run is 6.31 million cells, solved on one M4 Pro Mac.

<!-- image 2 -->
