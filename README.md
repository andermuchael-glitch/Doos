# Doos OS 2.0 — Lightweight Web Desktop

Doos OS is a browser-based desktop environment built with vanilla HTML, CSS and JavaScript. It is not a native operating system and does not execute Windows applications.

## Run
- Recommended: publish with GitHub Pages or serve this directory over HTTP/HTTPS.
- Open \`index.html\`. For PWA/offline support, use HTTPS (GitHub Pages works) or localhost.
- Opening the file directly (\`file://\`) works for the basic UI, but service workers/PWA require a secure origin.

## Included in 2.0
- Lightweight desktop, start menu, taskbar and draggable/minimize/maximize windows.
- IndexedDB storage for files and tasks.
- File manager: create folders/text files, import files (5 MB limit), rename/delete via right-click, download and export backup.
- Text editor with automatic save and TXT export.
- Task list with persistence.
- Calculator with input validation (no eval).
- Internal terminal commands: help, date, whoami, clear, ls, mkdir, touch, cat.
- Light/dark theme, backup/restore and local settings.
- Service worker caching for offline shell.

## Storage and privacy
Files and tasks remain in the current browser profile on the current device. Clearing browser site data may erase them. Export backups regularly. The login screen is a local profile selector, not secure authentication. No cloud sync is included.

## Hardware targets
The app avoids frameworks, external fonts and third-party runtime dependencies; apps load on demand and animations respect reduced-motion preferences. Actual performance depends on the browser and device. IndexedDB quota and file APIs vary by browser.

## Roadmap
Native OS integration, richer document formats, spreadsheet editor, PDF viewer, file-system access permission flow, robust file conflict handling, automated tests and signed releases are future work.