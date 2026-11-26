# Amicus Parallel developer handover

Single-event personal website for Amicus Civitas, Fire & Ice Masquerade. Keep all work on free plans; budget €0. Do not add paid services or a database without demonstrated need.

## Accounts and links
- Guest site: https://fire-water-party.vercel.app/
- Private host review: https://fire-water-party.vercel.app/admin
- Slideshow: https://fire-water-party.vercel.app/screen
- Printable QR: https://fire-water-party.vercel.app/qr
- GitHub repository: https://github.com/miguelreysu/fire-water-party (main)
- GitHub owner: miguelreysu; GitHub Free
- Vercel project: fire-water-party; Hobby
- Vercel project ID: prj_mWiuJS4eCG1V85njdaWxB5jfd4q5
- Vercel team ID: team_gwdqqkhuPFDZN6DSd8CxHTPY
- Vercel team slug: familiareysuagui-5163
- Cloudinary product environment/cloud name: u4krqt38; Free
- Dashboards: https://vercel.com/dashboard and https://console.cloudinary.com/

Account passwords and provider access tokens are not in this repository. Use the owner's existing accounts and authorized integrations. Server secrets already exist in Vercel production environment variables. Never commit them or put them in VITE_ variables.

## Stack and commands
React 19, Vite 6, JavaScript/JSX, CSS, Node 22, one Vercel Node serverless API, Cloudinary Node SDK 2, Sharp image optimization, Lucide React icons, qrcode, fflate, Vercel Runtime Cache. Exact versions are in package-lock.json. No separate database: Cloudinary stores authenticated images and settings JSON. Browser Cache API provides slideshow offline playback.

Clone the repository, run npm ci, npm test, npm run build. Local development: npm run dev. The API needs the production-style environment variables; see .env.example and README.md. Export them into the process, or use node --env-file=.env.local dev.mjs. Never overwrite production secrets just to deploy a UI change.

Vercel settings: framework Vite; install npm ci; build npm run build; output dist; Node 22.x. Deploy production through an authorized Git import/CLI or Vercel source-files deployment. Verify READY status, correct production alias, and live pages. Do not assume GitHub pushes auto-deploy: prior deployments used the Vercel source-files API. Never run live photo mutations inside a build command.

## Environment variables (server only)
CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, SESSION_SECRET, ADMIN_PASSWORD, EVENT_ID, APP_ORIGIN.
APP_ORIGIN=https://fire-water-party.vercel.app and EVENT_ID=fire-water. SESSION_SECRET is the existing cookie-signing secret; keep it. ADMIN_PASSWORD is the host login password. All provider secrets are already configured in Vercel. Ask the owner for any secret needed privately; never add it to this file.

## Files
- src/main.jsx: Home/Info/More on Amicus, upload modal, private admin, screen and QR routes.
- src/style.css: responsive appearance; recent overrides at the bottom.
- src/event-content.js: DJ timetable data and review snapshot selection helper.
- src/shared.js: settings defaults, migrations and validation.
- api/index.js: API/authentication/upload/Cloudinary/settings/moderation/export.
- server/security.js: session/security utilities.
- src/screen-cache.js and public/sw.js: offline image/shell caching.
- public/event/: host-provided stage receipt crops and Band Night poster.
- vercel.json: API/SPA rewrites, static asset exceptions and security headers.
- test/: nine automated tests, including 300 concurrent mocked uploads.

## Required behavior
Public tabs: Home, Info, More on Amicus. No public photo gallery or admin link. Home has prominent upload and Choose music for the Silent Disco buttons. Playlist URL is still pending: add an HTTPS musicUrl in admin Event settings & exports. Until then show coming soon. Info shows three swipeable DJ stages with original receipt artwork and accessible text; More on Amicus shows Band Night poster. Preserve the association branding and mysterious Fire & Ice aesthetic.

Uploads have no guest accounts, event code or consent checkbox. Keep the small removal note. Accept up to five per guest browser session; optimize/re-encode JPEGs to max 1600px, cap client payload at 600KiB, strip metadata. All new uploads MUST be pending authenticated assets. autoApprove is forcibly false, even if old settings request true.

Admin requires server-side password authentication with HttpOnly session cookies. Two review tabs: Photos currently in slideshow and Photos to add. Pending photos start ticked. Clicking toggles exclusion; Approve all publishes selected photos and deletes excluded photos from that review snapshot. Late-arriving uploads wait for the next review. Admin can remove approved photos and pause uploads. Do not accidentally change moderation back to automatic.

Screen polls every 30 seconds, prioritizes new photos, shuffles with occasional collages, and caches up to 80 optimized photos locally. Removed images disappear on successful refresh/reconnection. Offline devices cannot receive deletions until they reconnect. Cloudinary tag moderation is durable state; API lists are cached and paginated. Settings are a small authenticated raw JSON asset. JSON export includes private review links; keep it with the host.

## Verification and remaining work
Nine local tests and production build passed for the moderation update. Live backend integration previously tested nine real uploads (eight concurrent), pending protection, approval, delivery, deletion, export and pause. Those tests used an isolated short-lived runner, not a build command. Old photos were explicitly cleared Nov 26; do not wipe future guest photos without a new request.

Desktop browser pages and live API approval setting verified. Physical iOS Safari/Android Chrome, printed QR scanning and venue network/offline screen checks remain for the owner; mocked concurrency does not prove production capacity. Monitor Cloudinary/Vercel dashboards. About 1,500 optimized photos is the design target, not an unlimited free-tier guarantee. User still needs to supply the music playlist link.
