# India Code Webview Design

## Goal

Give authenticated Dictly Legal users an in-application India Code reference page at `https://www.indiacode.nic.in/`.

## User experience

- The main sidebar gains an **India Code** item alongside the existing legal-workflow navigation.
- Selecting it routes to `/india-code` and renders a dedicated page within the existing app shell.
- The page provides a concise title and an iframe that fills the available content area and loads the India Code home page.
- The iframe has a descriptive title for accessibility and supports normal embedded browsing.

## Architecture

- Add an `IndiaCode` page component under `frontend/src/pages`.
- Register the authenticated `/india-code` route in `frontend/src/App.js`.
- Add the sidebar entry in `frontend/src/components/AppShell.jsx`, using an existing Lucide legal/reference-style icon and the current active-link styling.
- No backend changes, storage, or new dependencies are required.

## Error handling

The page loads the remote website directly. If the India Code server denies iframe embedding via its security headers, browser policy will prevent the page from displaying; this cannot be overridden by the frontend. The initial implementation will still present the embedded view as requested and will not add an external-navigation fallback.

## Verification

- Production build completes successfully.
- Authenticated navigation exposes the India Code item.
- The `/india-code` route mounts the iframe with the requested URL.
