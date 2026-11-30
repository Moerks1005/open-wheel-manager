# Open Wheel Manager (v0.1)

Mobile-First Comic Motorsport Management Simulation mit 2D-Rennansicht, Teamfarben-UI und Live-Boxenstopp-/Undercut-Vorhersage.

## Projektstruktur
- `packages/sim-core` – Reine, deterministische TypeScript-Simulations-Engine (bereit für späteren 3D-Renderer & server-autoritativen Multiplayer)
- `apps/web` – Mobile-First React + TypeScript PWA im Comic-Stil
- `.github/workflows/deploy.yml` – Automatisches Deployment auf GitHub Pages

## Entwicklung & Build
```bash
npm install
npm run dev        # Lokaler Dev-Server
npm run build      # Produktions-Build -> apps/web/dist
```

## Deployment (Cloudflare Pages & GitHub Pages)
- **GitHub Pages**: Push auf `main` löst automatisch den Workflow `.github/workflows/deploy.yml` aus (in den Repo-Einstellungen unter *Settings → Pages → Source: GitHub Actions* aktivieren).
- **Cloudflare Pages**: Repository verbinden mit:
  - Build command: `npm run build`
  - Build output directory: `apps/web/dist`
