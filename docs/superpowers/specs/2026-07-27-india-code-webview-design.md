# India Code Webview Design

## Goal

Give authenticated Dictly Legal users a dependable India Code reference link at `https://www.indiacode.nic.in/`.

## User experience

- The main sidebar gains an **India Code** item alongside the existing legal-workflow navigation.
- Selecting it opens the India Code home page in a new browser tab, while the Dictly Legal tab remains open.
- The link has an external-link indicator and safe `noopener noreferrer` relationship attributes.

## Architecture

- Add an external-link entry in `frontend/src/components/AppShell.jsx`, alongside the existing sidebar navigation.
- The link is a normal anchor rather than an iframe or programmatic popup, so it is opened directly from the user's click and is not blocked by popup controls.
- No backend changes, storage, or new dependencies are required.

## Error handling

India Code denies iframe embedding through browser security headers. The sidebar therefore opens the site as a top-level browser page, where those headers do not apply. The app cannot choose a particular browser; the operating system uses the user's default browser.

## Verification

- The focused navigation test verifies the external URL, new-tab target, and security relationship attributes.
- Authenticated navigation exposes the India Code item as a direct external link.
