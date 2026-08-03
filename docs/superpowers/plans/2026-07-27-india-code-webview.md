# India Code External Link Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Change the authenticated India Code sidebar item to open `https://www.indiacode.nic.in/` in a new browser tab.

**Architecture:** `AppShell` renders ordinary router links for internal pages and a direct anchor for the India Code external page. The anchor opens the remote site directly from a click, avoiding both iframe blocking and popup blocking.

**Tech Stack:** React 19, React Router 7, Tailwind CSS, Lucide React, Jest via CRACO/Create React App.

## Global Constraints

- Use the exact remote URL: `https://www.indiacode.nic.in/`.
- Do not embed India Code in an iframe or retain an `/india-code` route.
- Open the URL with `target="_blank"` and `rel="noopener noreferrer"`.
- Do not add dependencies or backend changes.

---

## File Structure

- Modify `frontend/src/components/AppShell.jsx`: declare the external navigation item and render it as an anchor.
- Modify `frontend/src/App.js`: remove the unused India Code page import and route.
- Delete `frontend/src/pages/IndiaCode.jsx`: remove the blocked iframe implementation.
- Modify `frontend/src/pages/IndiaCode.test.jsx`: verify the exported navigation configuration instead of the removed iframe page.

### Task 1: Replace the blocked iframe with an external sidebar link

**Files:**
- Modify: `frontend/src/components/AppShell.jsx`
- Modify: `frontend/src/App.js`
- Modify: `frontend/src/pages/IndiaCode.test.jsx`
- Delete: `frontend/src/pages/IndiaCode.jsx`

**Interfaces:**
- Consumes: `NAV` exported from `AppShell.jsx`.
- Produces: an India Code configuration item with `href`, `target`, and `rel` fields.

- [ ] **Step 1: Write the failing navigation test**

Replace the iframe assertion in `frontend/src/pages/IndiaCode.test.jsx` with:

```jsx
import { NAV } from "../components/AppShell";

test("opens India Code in a new browser tab", () => {
  expect(NAV).toContainEqual(expect.objectContaining({
    label: "India Code",
    href: "https://www.indiacode.nic.in/",
    target: "_blank",
    rel: "noopener noreferrer",
  }));
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `CI=true yarn test --watchAll=false IndiaCode.test.jsx`

Expected: FAIL because `NAV` is not exported and the current item is an internal route.

- [ ] **Step 3: Implement the external item and remove the iframe route**

In `AppShell.jsx`, export `NAV`, change the India Code item to include its `href`, `target`, and `rel`, and branch the sidebar rendering so items with `href` render as anchors. In `App.js`, remove the `IndiaCode` import and `/india-code` route. Delete the iframe component file.

- [ ] **Step 4: Run the test to verify it passes**

Run: `CI=true yarn test --watchAll=false IndiaCode.test.jsx`

Expected: PASS with one passing test.

- [ ] **Step 5: Verify the source contract**

Run: `rg -n 'https://www\\.indiacode\\.nic\\.in/|target: "_blank"|noopener noreferrer|nav-india-code' src/components/AppShell.jsx src/pages/IndiaCode.test.jsx`

Expected: the exact URL, target, relationship attributes, and navigation test id are present; no `IndiaCode` import, route, or page file remains.

- [ ] **Step 6: Commit the behavior change**

```bash
git add frontend/src/App.js frontend/src/components/AppShell.jsx frontend/src/pages/IndiaCode.jsx frontend/src/pages/IndiaCode.test.jsx
git commit -m "fix: open India Code externally"
```

## Plan Self-Review

- Spec coverage: the task removes the denied iframe and replaces it with a direct, user-initiated external link using the exact URL and safe browser attributes.
- Placeholder scan: no implementation placeholders remain.
- Type consistency: `NAV` is exported in the implementation and imported by the test under the same name.
