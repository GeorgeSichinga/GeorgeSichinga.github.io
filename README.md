# georgesichinga.github.io

Personal portfolio of George Sichinga: agricultural economics, data science, and environment and climate modelling, based in Lilongwe, Malawi.

Live site: https://georgesichinga.github.io

## What's here

| Path | What it is |
|---|---|
| `index.html` | The whole page: intro, projects, experience, teaching, conferences, tools, education, contact |
| `css/site.css` | All styles. Light and dark mode follow the visitor's device setting |
| `js/site.js` | The typing effect on the intro |
| `js/air.js` | Draws the Lilongwe PM2.5 chart from `data/air.json` as plain SVG, no chart library |
| `img/` | Optimised photos (WebP with JPG fallback), the social preview card and the tool icon sprite |
| `data/air.json` | Daily mean PM2.5 for Lilongwe, last 30 days |
| `tools/airquality/` | Go program that builds `data/air.json` from the Open-Meteo air quality API |
| `.github/workflows/pages.yml` | Runs the Go program daily and publishes the site to GitHub Pages |

No framework, no build step, no web fonts or icon CDNs. The first page load is about 30 KB.

## Preview locally

```
python -m http.server 8000
```

Then open http://localhost:8000.

## Refresh the air quality data

Needs Go 1.27 or later.

```
cd tools/airquality
go test ./...
go run . -out ../../data/air.json
```

The data is modelled, not measured by ground sensors. It comes from the [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api), which uses the CAMS global model from the Copernicus Atmosphere Monitoring Service.

## Deployment

GitHub Actions runs `.github/workflows/pages.yml` on every push to `main` and every day at 04:00 UTC (06:00 in Malawi). It tests and runs the Go program, then publishes the site. If Open-Meteo is unavailable, it keeps the data that is already live.

The repository setting Settings → Pages → Source must be **GitHub Actions**. GitHub pauses scheduled workflows after 60 days without a push; re-enable it in the Actions tab if the chart says the data is out of date.

## Credits

- Tool icons: [Simple Icons](https://simpleicons.org) (CC0)
- Air quality data: Open-Meteo and CAMS (Copernicus Atmosphere Monitoring Service)
