# Tourvirtu

**Explore beyond the frame.** Tourvirtu is an open-source starting point for a platform that lets people create and explore interactive 360° virtual tours.

## MVP features

- Interactive 360° panoramic viewer powered by Three.js
- Mouse and touch drag navigation
- Direction pad with 90° turns
- Zoom controls and fullscreen mode
- Responsive landing page and demo experience

## Run locally

```bash
npm install
npm run dev
```

Create a production build:

```bash
npm run build
npm run preview
```

## Deploy to GitHub Pages

The included GitHub Actions workflow builds the Vite app and publishes the `dist` directory to GitHub Pages on every push to `main`.

In the repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.

## Roadmap

- [ ] Multiple tour scenes and hotspot navigation
- [ ] Upload and manage panoramic images
- [ ] Tour editor and shareable public tour links
- [ ] Accounts and cloud storage
- [ ] Mobile gyroscope and pinch-to-zoom

## Credits

The initial demo panorama is loaded from the Photo Sphere Viewer sample assets. Replace it with your own equirectangular 360° panorama when creating a tour.

> Deployment pipeline: GitHub Actions (Vite build) — GitHub Pages source is configured to GitHub Actions.
