# India Code Webview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an authenticated India Code sidebar tab that displays `https://www.indiacode.nic.in/` inside Dictly Legal.

**Architecture:** A focused `IndiaCode` page owns the embedded remote content. The existing React Router route places that page beneath `AppShell`, while a new `NAV` item exposes it through the sidebar without changing backend services or dependencies.

**Tech Stack:** React 19, React Router 7, Tailwind CSS, Lucide React, CRACO/Create React App.

## Global Constraints

- Use the exact remote URL: `https://www.indiacode.nic.in/`.
- Keep the feature inside authenticated `AppShell` navigation at `/india-code`.
- Do not add dependencies or backend changes.
- Do not implement an external-browser fallback.
- Preserve the established light/dark styling and accessibility conventions.

---

## File Structure

- Create `frontend/src/pages/IndiaCode.jsx`: dedicated India Code page and iframe.
- Modify `frontend/src/App.js`: import and register the authenticated route.
- Modify `frontend/src/components/AppShell.jsx`: expose the India Code navigation item.

### Task 1: India Code page, route, and navigation

**Files:**
- Create: `frontend/src/pages/IndiaCode.jsx`
- Modify: `frontend/src/App.js`
- Modify: `frontend/src/components/AppShell.jsx`

**Interfaces:**
- Consumes: authenticated outlet in `App.js` and the `NAV` array in `AppShell.jsx`.
- Produces: default `IndiaCode()` React component mounted at `/india-code`, plus the `nav-india-code` sidebar control.

- [ ] **Step 1: Confirm the existing app has no dedicated frontend test harness**

Run: `find frontend/src -name '*.test.*' -o -name '*.spec.*'`

Expected: no existing page or navigation tests, so use the project’s production build as the focused compile and integration check without introducing a new test dependency.

- [ ] **Step 2: Add the failing route import and route declaration**

In `frontend/src/App.js`, add the import and route before creating the page:

```jsx
import IndiaCode from "@/pages/IndiaCode";

// inside the authenticated AppShell route
<Route path="/india-code" element={<IndiaCode />} />
```

- [ ] **Step 3: Run the production build to verify it fails**

Run: `yarn build`

Expected: FAIL with a module-resolution error for `@/pages/IndiaCode` because the page has not yet been created.

- [ ] **Step 4: Create the minimal embedded page**

Create `frontend/src/pages/IndiaCode.jsx` with the exact component:

```jsx
export default function IndiaCode() {
  return (
    <section className="flex min-h-[calc(100vh-8rem)] flex-col gap-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#71717A] dark:text-[#94A3B8]">
          Legal Reference
        </p>
        <h1 className="mt-1 font-serif-heading text-3xl font-bold text-[#0F172A] dark:text-[#E2E8F0]">
          India Code
        </h1>
      </div>
      <div className="flex-1 overflow-hidden rounded-lg border border-[#E4E4E7] bg-white shadow-sm dark:border-[#1F2937] dark:bg-[#111827]">
        <iframe
          src="https://www.indiacode.nic.in/"
          title="India Code legal reference"
          className="h-full min-h-[720px] w-full border-0"
        />
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Add the sidebar item**

In `frontend/src/components/AppShell.jsx`, import `BookOpen` from `lucide-react` and append this entry to the existing `NAV` array:

```jsx
{ to: "/india-code", label: "India Code", icon: BookOpen, testId: "nav-india-code" },
```

- [ ] **Step 6: Run the production build to verify it passes**

Run: `yarn build`

Expected: PASS with a generated `frontend/build` directory and no compilation errors.

- [ ] **Step 7: Inspect the built source contract**

Run: `rg -n 'india-code|https://www\.indiacode\.nic\.in/|nav-india-code' frontend/src/App.js frontend/src/components/AppShell.jsx frontend/src/pages/IndiaCode.jsx`

Expected: route, sidebar test id, and exact iframe URL each appear once in the intended file.

- [ ] **Step 8: Commit the implementation**

```bash
git add frontend/src/App.js frontend/src/components/AppShell.jsx frontend/src/pages/IndiaCode.jsx
git commit -m "feat: add India Code webview"
```

## Plan Self-Review

- Spec coverage: Task 1 creates the dedicated page, authenticated route, sidebar entry, full-height embedded URL, accessible iframe title, and build/source verification. No backend or dependency work is included.
- Placeholder scan: no placeholders or deferred implementation wording remain.
- Type consistency: `IndiaCode` is the default export, import, and JSX route element name throughout.
