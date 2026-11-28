---
name: "Kutta"
oneLiner: "A CFD solver for car aerodynamics, written from the first equation up: hand-written GPU kernels, algebraic multigrid, research-grade turbulence physics and its own mesher, built to go head to head with Ansys Fluent."
tier: room
order: 4
stage: in-development
since: 2026-10-29
sprite: kutta
role: "Solo"
status: "In active development."
stack: ["C++20", "CUDA", "Metal", "Qt 6"]
links:
  - { label: "GitHub", href: "https://github.com/ezzy1630/Kutta" }
icon: "../../assets/projects/kutta/icon.png"
images:
  - src: "../../assets/projects/kutta/fsae-run.png"
    alt: "Kutta workbench showing pressure-coefficient contours on a Formula Student car after 1,600 iterations"
    caption: "A Formula Student car in the Kutta workbench, 1,600 iterations."
  - src: "../../assets/projects/kutta/windsor-run.png"
    alt: "Kutta workbench showing the pressure field around the Windsor body"
    caption: "The Windsor body, a standard automotive test shape."
---

Kutta reads the same Fluent cases engineers already use, runs the k-ω SST turbulence model, meshes straight from CAD with rotating wheels and a rolling road, and has its own desktop workbench. One set of kernels runs on CUDA, Metal and a CPU reference.
