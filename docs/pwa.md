# The installable app (PWA)

How the app installs, updates and behaves offline: the service worker, the update notices, the install button, the offline notice, and the icons. How a release reaches the server is in [deployment.md](deployment.md).

## How it works

- Service worker registration and updates: `src/components/UpdatePrompt.tsx` (uses `virtual:pwa-register/react`, with `registerType: 'prompt'`). A new version is never forced on the user: while it installs, a notice says so (at the bottom left; on phones and tablets, below 900 px, at the top, where it can't cover the offline notice or the install button), and once it is installed the user picks Reload (the new version takes over and the page reloads) or Later (the running version stays; the new one takes over once every window of the app is closed). On phones, below 600 px, the two buttons sit under the message, so the message keeps the full width. A Reload in another tab asks in this one too rather than reloading it. Besides the browser's check on every load, the app checks for a new version every hour while it is open and online.
- Install prompt: `src/components/InstallPrompt.tsx` keeps the browser's own banner away on `beforeinstallprompt` and shows an MUI button instead, which opens the browser's install prompt once.
- Offline notice: `src/hooks/useOnlineStatus.ts` follows the browser's `online`/`offline` events, and `App.tsx` shows `src/components/Offline.tsx` over the page while offline. The page stays mounted, so unsaved changes (such as an open memo edit) survive the connection dropping; saving while offline shows a "Cannot reach the server" error and keeps the form.
- Icons & manifest: `public/logo192.png`, `public/logo512.png`, and the PWA manifest are configured in `vite.config.ts` (via `VitePWA`). `public/favicon.ico` (16, 32 and 48 px) and `public/apple-touch-icon.png` (180 px, on white) are made from `public/logo512.png` and linked from `index.html`.

Open DevTools → Application to inspect the registered service worker and cached resources.
