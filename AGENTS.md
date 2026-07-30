# Glyft Repository Context

Use this file as the first source of context before modifying this repository. Keep it updated whenever architecture, workflow, or major features change.

## Repository

- Repository: `cadornajansen/glyft`
- Default integration branch: `main`
- Feature work: create a task-specific branch from `main`
- Main stack: React, Vite, TypeScript, Fabric.js, Zustand, Dexie, Tailwind CSS
- Product: local-first browser graphics editor
- Package manager: npm (`package-lock.json` is authoritative)

## Required workflow

1. Read this file before editing.
2. Inspect the current implementation before changing behavior.
3. Make changes on the requested branch; do not assume `main` is the target.
4. Prefer small, focused commits with descriptive messages.
5. Run or verify:
   - `npm run lint`
   - `npm run test`
   - `npm run build`
6. Check GitHub Actions before claiming completion.
7. Do not close an issue until its acceptance criteria are implemented and verified.
8. Update this file when a change affects architecture, conventions, or major feature status.

## Engineering conventions

- Build UI through React components and React state.
- Do not inject application UI using `document.createElement`, `MutationObserver`, delayed DOM clicks, or manual DOM event wiring when a React integration point exists.
- Keep persistence and UI concerns separated.
- Avoid monkey-patching private controller methods unless no public integration point exists; document any runtime patch clearly.
- Preserve existing project data and document compatibility.
- Treat Fabric object type values as runtime data that may differ between Fabric versions, for example `i-text` versus `itext`.
- Use structural runtime interfaces when TypeScript access modifiers make controller prototype augmentation unsafe.
- Keep frontend-only requests isolated from database and serialization behavior.

## Core architecture

- `src/app/`
  - Root application composition, route resolution, error boundary, and global styles
- `src/features/editor/canvas/`
  - Fabric controller, document restoration, history, viewport, snapping, object, layer, image, and selection services
- `src/features/editor/export/`
  - High-resolution raster and SVG export service
- `src/features/editor/components/`
  - Toolbar, layers, properties, status, export UI, and editor property controls
- `src/features/editor/state/`
  - Editor Zustand UI state
- `src/features/projects/persistence/`
  - Dexie project persistence and transaction-safe project updates
- `src/features/projects/recovery/`
  - Corrupt-project recovery artifact download and dialog
- `src/features/templates/`
  - Portable `.glyft` serialization and ready-made template catalog
- `src/components/Sidebar.tsx`
  - Deferred mixed project/template UI; split only during responsibility cleanup
- `src/canvas/install*.ts` and `src/canvas/layerSelectionBridge.ts`
  - Deferred runtime compatibility patches; replace gradually rather than treating as permanent architecture

## Current implemented features

- Recursive grouped layers and nested selection support
- Recursive group deserialization
- Versioned canvas document validation with recoverable object-level warnings
- Compact Fabric selection controls
- Element context menu
- High-quality 2x raster export with safe pixel limits
- Click-controlled export dropdown with loading state
- Text typography controls:
  - font family
  - custom font size and presets
  - weight
  - bold
  - italic
  - underline
- Portable `.glyft` template import/export with bundled image assets
- Ready-made template catalog integration
- Compact sidebar project rows with side thumbnails and placeholder graphics
- GitHub Actions CI for dependency install, typecheck, unit tests, and production build
- Vitest unit test suite verifying database preservation (rename, dimensions, future metadata, missing projects, concurrency)

## Template workflow

- Create a project in Glyft.
- Use `Export > Save as template` to produce a `.glyft` file.
- Use the `Import .glyft` button beside Export to load a shared template.
- Review the package and preview.
- Add approved templates to `src/templates/catalog.ts`.
- Keep catalog data reusable by both the editor and a future landing-page templates route.

## Known constraints

- Fonts are referenced by family name; font binaries are not bundled.
- Ready-made templates remain empty until approved packages are added.
- Browser/runtime behavior should still be manually tested after CI because the current suite does not cover full editor interaction behavior.

## Latest context checkpoint

- Template UI is implemented through React components.
- `src/templates/installTemplateTransferUI.ts` remains removed.
- Save-as-template remains in `ExportDropdown.tsx`.
- `.glyft` import is now positioned directly beside the main Export button.
- Sidebar project cards show a generated placeholder graphic when no thumbnail exists.
- Latest implementation commits before this context update: `84e96555750298b57577b60d13c2da6b51fd8871` and `3a052523a116aa469d49eb726f80379559cd841e`.
- Vitest test framework added as a devDependency with global `fake-indexeddb` isolation for persistence testing (`npm run test`).
- Autosave metadata integrity issue (Issue #5) fixed by extracting transaction-safe persistence helper `src/db/saveProjectCanvasState.ts` and updating `src/App.tsx` with double state checks.
- GitHub Actions now runs `npm run test` between typecheck and production build.
- Remaining testing gaps (Issue #11): broader coverage for serializer, history, export, and browser-based end-to-end regression tests.
- Fixed three critical data-integrity issues (Artboard dimension persistence, Sidebar project rename overwriting newer canvas data, and Sidebar duplicate copying stale project data) by introducing `src/db/updateProjectMetadata.ts` containing targeted transactional helpers.
- Extended the Vitest suite in `src/db/saveProjectCanvasState.test.ts` to include 7 new regression tests verifying metadata preservation, concurrency, and independent duplicate states.
- Canvas document loads now reject invalid document envelopes, skip malformed individual objects with structured warnings, and offer a raw-project recovery download for fatal corruption.
- npm is the sole supported package manager; starter AI/server dependencies and alternate lockfiles are removed.
- Source-architecture Phase 1 moved stable app, editor, project, recovery, and template modules into feature-owned directories without behavior changes. `App.tsx`, `Sidebar.tsx`, `types.ts`, pages, and runtime patch files remain intentionally deferred.
- Source-architecture Phase 2A moved project loading, controller lifecycle sequencing, autosave debounce guards, and document-recovery actions into `src/features/projects/session/`. `App.tsx` retains editor UI, layout effects, commands, and recovery presentation.
