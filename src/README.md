# `src/`

Frontend React 19 + TypeScript application.

- `core/`: Pure deterministic engines (`money`, `inventory`, `budget`, `rag`, `resume`, `plugins`, `profile`, `workspace`, `stl`, `scheduler`, `procurement`, `lessons`, `coach`, `linkedin`) and their `*.test.ts` suites.
- `components/`: Shared Engineering Workbench chrome (`Sidebar`, `CommandPalette`, `InspectorDrawer`, `StatusStrip`, `Modal`, `StlViewer`, `ProjectHardwareTabs`).
- `views/`: Section screens (`DashboardView`, `InventoryView`, `ProjectsView`, `ProjectDetailView`, `SchedulerView`, `OrdersView`, `LessonsView`, `CoachView`, `RoadmapView`, `AssistantView`, `LibraryView`, `PluginsView`, `ProfileView`, `SettingsView`).
- `hooks/`: `useWorkspace.ts` state & non-destructive `localStorage` persistence.
- `data/`: Initial seed workspace (`seed.ts`).
- `types/`: Shared TypeScript domain contracts (`domain.ts`).

Run unit tests:
```bash
npm test
```
