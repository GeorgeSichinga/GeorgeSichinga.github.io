# Working rules for this site

Static personal portfolio for George Sichinga, served by GitHub Pages at https://georgesichinga.github.io.

## Purpose
- A general portfolio, not aimed at one job or employer. Present the whole person: data science, agricultural economics, field research and M&E, teaching, and community work.
- Give a quick overview first, then let visitors explore.
- Lead with the strongest work: the PM2.5 forecasting thesis and the tomato disease CNN (HPC cut training from 3 days to under 2 hours).

## Style
- Lightweight, in the spirit of sumandey.in and kamaldeenkehinde.com: a short first-person intro, one line per item, small labels, little decoration.
- Plain, specific English. No buzzwords.
- Fast on phones and slow connections, accessible, easy to find on Google, simple to maintain.
- Plain HTML with separate CSS and JavaScript files. No framework unless it is justified. Avoid third-party fonts, icon CDNs and heavy libraries.

## Stack
- A Go program fetches Lilongwe PM2.5 from the Open-Meteo air quality API, computes daily means and writes `data/air.json`.
- JavaScript charts it and shows a clear message if the data is unavailable. Label it as modelled data and credit Open-Meteo and CAMS.
- GitHub Actions runs the Go program daily and deploys to Pages (Pages cannot run a Go server).

## Content rules
- Facts come from the CVs in `private/`, which git ignores. Never commit anything in `private/`.
- Never invent results, dates, links, metrics or testimonials. Ask instead.
- BSc Agricultural and Applied Economics, LUANAR: 2019 to 2024.
- The 2025 MAR Phiri and Associates role was Field Enumerator.
- Include the 2023 to 2024 freelance M&E work with LUANAR's Economics Department.
- Describe the Power BI skill as basic.
- Never publish referees' names or contact details. Write "References available on request".
- Get evidence and exact wording before publishing the EmpowerBros USAID and Youth Well-Being Prize claims.
- Label the USSD market linkage platform for legume farmers "In progress". Describe only what it is meant to do, claim no users or results, and do not link to its code.
- Label the PM2.5 air quality project "In progress".
- Label the crop calendar shifts project "In progress" until it has results from real CHIRPS data (the repo's data files are synthetic test data). It does not use ERA5.
- Never make a repo public or link to unfinished work. Link only repos that are already public, and check with George before adding each link.
- Where a project has no public code, give a short description (and a screenshot or chart if George provides one). Never write "repo coming soon".
- Keep the phone number visible in the contact section, with tap-to-call and WhatsApp links, alongside the email.

## How to work
- Ask when unsure, especially about facts, design choices or deleting anything. Ask at most 3 questions at a time, each with a recommended answer.
- Work on a branch, one phase at a time, with small, clear commits.
- Commits are authored by George Sichinga only. Do not add Claude co-author or "Generated with" lines.
- After each phase: test it, explain how to preview it, and wait for approval.
- Never push, merge or change GitHub settings without asking.
- George is learning Go and JavaScript: briefly explain the important parts.

## Phases
0. Setup (.gitignore, this file)
1. Content: update from the CVs and fix errors
2. Design: layout, mobile, accessibility (show the direction before rebuilding)
3. Go air quality feature and deployment workflow
4. SEO: metadata, social preview, sitemap.xml, README
5. GitHub profile README and project READMEs

## Preview locally
```
python -m http.server 8000
```
Then open http://localhost:8000.

## Refresh the air quality data
```
cd tools/airquality
go test ./...
go run . -out ../../data/air.json
```
GitHub Actions (.github/workflows/pages.yml) does this daily and deploys the site.
It needs Settings -> Pages -> Source = "GitHub Actions" (ask George before changing settings).
