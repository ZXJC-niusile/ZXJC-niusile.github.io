# 松鹤猫院 (ZXJC) — Content & Architecture Maintenance Guide

This website is built with **Astro 5 + TypeScript + React Islands + Tailwind CSS v4 + Three.js GPGPU Particles + Custom GLSL + MDX + KaTeX + Shiki + Mermaid + Pagefind** for zero-server static hosting on **GitHub Pages**.

### Route Architecture Overview
- **`/` (`src/pages/index.astro`)**: Restored two-stage **Colorful Smoke WebGL Fluid (`public/landing/`) + SVG Liquid Wave Curtain + Matrix Digital Rain (`public/matrix/`)** portal landing page, updated with **松鹤猫院 · ZXJC** branding, keyboard accessibility, direct bypass pill (`直达展厅首页 → /home/`), and 7-section portal cards.
- **`/home/` & `/en/home/` (plus `/en/`)**: Studio Home (`HomeView.astro`) featuring the interactive GLSL discrete graph-flow lattice canvas, Selected Works exhibition plates, Research/Open Source diptych, Beyond the Screen, and Connect monolith.
- **Interactive Page Particles (`src/scripts/particles/`)**: Restored Three.js + `PoissonDiskSampling` GPGPU FBO particle ring overlay (`#particles-container`), bundled locally without external CDN dependencies. Automatically adapts between light-surface and dark-surface (`observatory`) palettes, pauses when the tab is hidden, respects `prefers-reduced-motion`, and stays disabled on formal Academic CV (`/cv/`, `/en/cv/`) and `@media print`.

All sections reuse a single source of truth under `src/data/` and `src/content/` so updates stay synchronized across Home, Projects, Research, Open Source, Writing, Life, and the bilingual Academic CV.

---

## 1. Local Development & Verification

```bash
npm install
npm run dev            # Local dev server (http://localhost:4321)
npm run collect:github # Refresh src/data/github-snapshot.json from public GitHub API
npm run check          # Astro diagnostics + TypeScript strict check
npm run build          # Static build to dist/ + Pagefind search indexing
npm run preview        # Preview production dist/ locally
npm run test:e2e       # Run Playwright E2E + responsive + print verification
```

---

## 2. Adding a New Writing Article (MDX)

1. Create a new `.mdx` (or `.md`) file in `src/content/writing/`, e.g. `src/content/writing/my-new-post.mdx`:

```mdx
---
title: "文章标题"
description: "简洁准确的摘要，将用于列表页、SEO 与 Open Graph。"
date: 2026-12-01T10:00:00+08:00
lang: "zh" # or "en"
categories:
  - "系统工程"
tags:
  - "MLLM"
  - "PyTorch"
legacyPaths: []
featured: false
---

支持标准 Markdown、KaTeX 公式（行内 `$E=mc^2$` 与块级 `$$...$$`）、Shiki 代码块（自动附带复制按钮）、Mermaid 流程图（使用 `mermaid` 代码块），以及按需导入交互式 React 组件。
```

2. Run `npm run build` — Astro automatically generates both `/writing/my-new-post/` and `/en/writing/my-new-post/` (displaying an honest "Simplified Chinese original only" banner on `/en/` until a dedicated English version is provided) and indexes the full text into Pagefind.

---

## 3. Adding a New Project or Personal Product

1. Open `src/data/projects.ts` and append a new `ProjectEntry` object to `PROJECTS`:
   - Set `tier`: `'featured'`, `'other'`, or `'archive'`.
   - Provide verified `githubUrl`, `docsUrl`, or `demoUrl` (omit fields that do not exist).
   - If the project has real product screenshots or official diagrams, place them in `public/projects/<slug>/` and list them in `authenticImages`.
   - If it is a CLI / backend / pipeline tool without a GUI, fill in `architectureStages` — the `ProjectVisual` component automatically renders an interactive pipeline schematic (never fabricate fake UI screenshots).
2. Astro automatically generates `/projects/<slug>/`, `/en/projects/<slug>/`, updates Projects index, and includes Featured/Other projects in Academic CV.

---

## 4. Adding or Publishing an Academic Paper

1. Open `src/data/publications.ts`.
2. Add or update a `PublicationEntry`:
   - **Editorial safeguard:** Set `published: true` and `status: 'published'` **only after** formal publication with a verified publisher URL / DOI.
   - Example: Paper B (`ieee-smc-2026-llmpafl`) is already pre-staged with verified SMC 2026 program metadata (`published: false`). Once IEEE Xplore indexes it, fill in its verified `doi`, `doiUrl`, `pages`, and `bibtex`, then flip `published: true` and `status: 'published'`.
3. Both **Research** (`/research/`, `/en/research/`) and **Academic CV** (`/cv/`, `/en/cv/`) automatically reflect formally published papers with zero duplicate editing.

---

## 5. Updating Life (Football, Cycling & Now)

Open `src/data/life.ts`:
- **Now:** Update `nowLastUpdated` and `nowItems`.
- **Football:** Append real match reflections to `footballEntries` (supports optional photos in `public/life/`).
- **Cycling:** Append real ride logs to `cyclingEntries` (supports `date`, `route`, `distanceKm`, `elevationM`, `duration`, `image`, and `gpxFile`). Never enter synthetic distances or rides.

---

## 6. Updating Academic CV & Personal Metadata

Open `src/data/profile.ts`:
- Update `education`, `researchInterests`, `technicalSkills`, or populate optional `researchExperience` / `honors` arrays.
- Empty optional sections stay hidden automatically until real entries are added.
- Visit `/cv/` or `/en/cv/` and click **Print / Save PDF** (`Ctrl+P` / `Cmd+P`) to generate a clean A4 academic PDF with preserved clickable links and crisp CJK/Latin typesetting.

---

## 7. GitHub Pages Deployment Setup (One-Time Switch from Legacy Hexo `docs/`)

Because this redesign replaces Hexo's auto-committed `docs/` workflow with official GitHub Actions artifact deployment (`dist/`):
1. Review and merge branch `redesign/songhe-maoyuan` into `main` when ready to go live.
2. In GitHub repository **Settings → Pages → Build and deployment**, switch **Source** from `Deploy from a branch (docs/)` to **`GitHub Actions`**.
3. The workflow `.github/workflows/deploy.yml` will build Astro + Pagefind and deploy automatically on every push to `main`.
4. `.github/workflows/refresh-github-stats.yml` refreshes `src/data/github-snapshot.json` weekly using `GITHUB_TOKEN` (public data only, zero client-side secrets).
