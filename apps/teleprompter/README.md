# Teleprompter

Served at natevr.net/teleprompter/. React and Vite, no backend.

```
npm ci
npm run dev     # http://localhost:5601
npm test
npm run build
```

## Published script

`public/script.json` holds the latest video script, encrypted (this repository and the site are public). The
youtube-edit skill writes it with `teleprompter.mjs`; do not edit it by hand. The app opens each newly published script
once the device has the passphrase. A pasted script stays until the next one is published.

## Keys

Space / Page Down: play or pause. Page Up or R: restart. Up / Down: speed. M: mirror. F: full screen.
