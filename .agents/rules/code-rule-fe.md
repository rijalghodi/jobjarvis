# Frontend Code Rules

## Core Principles: Readability & Simplicity

- **Simpler is better**: Prefer explicit, flat, predictable code over clever abstractions or deeply nested JSX.
- **Keep files focused and small**: Aim for under ~250 lines per file. Never create "god files" containing multiple independent forms, tabs, or sections. If a page has multiple tabs or distinct sections, keep the page file as a thin coordinator (fetching route data, rendering layout/tabs) and extract each tab/section into its own component file.
- **Match code order to visual order**: Order components, tabs, and helper functions in the same top-to-bottom sequence they appear on screen. Remove dead props, unused helpers, and stale comments immediately.
- **Consistent UI primitives**: Do not mix ad-hoc label/input markup (`<span>`, raw `<div>` wrappers, duplicate sticky bars) across forms. Reuse shared layout primitives (`FormSection`, `FormField`, `SaveBar`) everywhere.

## Packages

- Use `pnpm` to install packages and `pnpm dlx` to run one-off CLIs.
- Use `@/` alias for imports from `src/` and do not add `.js`, `.ts`, or `.tsx` suffixes to import paths. Example: `import { Button } from "@/components/ui/button";`

## UI

- Use `shadcn/ui` components (Radix UI variant) first.
- If a shadcn component is missing, install it: `pnpm dlx shadcn@latest add <component>`. Do not hand-write it.
- If a shadcn component exists, use it without overriding unless a deliberate adjustment is needed.
- Use `lucide-react` for icons.
- Use `cn()` from `@/libs/utils` to concat component classes with condition.
- Style with Tailwind classes. Write custom CSS only when Tailwind cannot express it.
- Use `motion` mindfully for subtle micro-interactions that enhance UX.
- Make components reusable and composable.
- Prefer a single exported component per file, unless helper components are tiny and tightly coupled to that single component.

## Components

- Use named exports only. No default exports.
  ```tsx
  export function LoginForm() { ... }
  ```
- Name files in kebab-case: `login-form.tsx`, `persona-schema.ts`.
- Use `<Button asChild>` when wrapping a button around `<Link>`, `<a>`, or another interactive element.

## Forms

- Use `react-hook-form` for form state and `zod` with `@hookform/resolvers/zod` for validation.
- **Centralize schemas and option constants**: Keep Zod schemas, inferred form types, default values, and domain option lists (select options, tag suggestions) in `src/lib/*-schema.ts` — never scatter schemas or inline magic arrays inside JSX.
- **Prefer `register()` over `<Controller>` for native inputs**: Use `{...form.register("field")}` (and `{ valueAsNumber: true }` for numeric inputs) on standard `<Input>` and `<Textarea>` elements. Reserve `<Controller>` for non-native controlled components (`Select`, `Checkbox`, `TagInput`, `ChoiceGroup`).
- **Wrap repeated controlled inputs**: When a custom input + `<Controller>` pattern appears more than twice (e.g. `TagField`, `CheckboxField`, `MoneyField`), extract a thin typed field component instead of repeating `<Controller>` boilerplate.
- **Preserve accurate `isDirty` state**: When populating a form from an external action (e.g. file import/extraction) before saving to the server, use `form.reset(values, { keepDefaultValues: true })` or `form.setValue(name, value, { shouldDirty: true })` so `formState.isDirty` stays `true` until saved.
- Add informative placeholder text to all inputs; use `"****"` for password fields.

## API & Server State (TanStack Query)

- Use `@tanstack/react-query` for server state (`useQuery`, `useMutation`) instead of manual `useState` + `useEffect` fetch boilerplate or React Context wrappers for server lists.
- **One resource per file in `src/api/`**:
  - `src/api/client.ts` owns the shared fetch wrapper (`api.get`, `api.post`, `api.put`, `api.patch`, `api.delete`, `api.upload`) and shared guards like `isValidId(id)`.
  - Split endpoints by sub-resource (`personas.ts`, `resumes.ts`, `answers.ts`, `templates.ts`) rather than cramming multiple sub-domains into one large file, even if their backend URLs share a prefix.
- **Consistent 3-part layout per API module** (`Keys` → `Fetch functions` → `Hooks`):
  ```ts
  export const itemKeys = {
    all: ["items"] as const,
    lists: () => [...itemKeys.all, "list"] as const,
    details: () => [...itemKeys.all, "detail"] as const,
    detail: (id: number) => [...itemKeys.details(), id] as const,
  };

  const getItems = () => api.get<Item[]>("/items");
  const deleteItem = (id: number) => api.delete(`/items/${id}`);

  export const useItems = () => useQuery({ queryKey: itemKeys.lists(), queryFn: getItems });

  export const useDeleteItem = () => {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: deleteItem,
      onSuccess: (_, id) => {
        qc.removeQueries({ queryKey: itemKeys.detail(id) });
        qc.invalidateQueries({ queryKey: itemKeys.lists() });
      },
    });
  };
  ```
- **Strict dependency direction**: `src/api/*` may import from `@/api/client` and `@/types` (or define explicit API payload types like `PersonaUpdateInput`, `ResumePayload`), **never** from UI form schemas (`@/lib/*-schema`). Avoid loose `Partial<Model>` when an endpoint expects required fields or a full `PUT` body.
- **Keep fetchers & hooks concise**:
  - Use `api.get` / `api.post` / `api.put` / `api.delete` / `api.upload` — never repeat `JSON.stringify` or headers across resource files.
  - Use `enabled: isValidId(id)` instead of repeating `Number.isFinite(id) && id > 0`.
  - Pass single-argument fetch functions directly (`mutationFn: deletePersona`) without redundant arrow wrappers, and mirror names between fetchers and hooks (`extractResume` ↔ `useExtractResume`).
- **Scoped query keys & targeted invalidation**:
  - Do **not** nest independent sub-resources (e.g. resumes, answers) under a parent's detail key if updating the parent shouldn't refetch them.
  - **Do** nest tightly coupled child views (e.g. `versions: (id) => [...resumeKeys.detail(id), "versions"]`) so one `invalidateQueries({ queryKey: resumeKeys.detail(id) })` refreshes both.
  - When a mutation returns the updated entity, write it straight to cache (`qc.setQueryData(keys.detail(saved.id), saved)`) and invalidate `keys.lists()` rather than wiping `keys.all`.

## Client State & Data Flow

- Prefer local component state and explicit props for UI state.
- **Avoid competing `useEffect` hooks**: Never put two `useEffect` hooks in the same component that race to reset or mutate the same state/form. Gate form mounting on query readiness (`if (isLoading || !data) return <Skeleton />`) so initial `defaultValues` come straight from query data.
- Use `zustand` only for client state that is truly global, changes frequently, and is shared across unrelated pages.

## Folder Structure

```
web/
├── css/
├── images/
└── src/
    ├── api/                    # TanStack Query modules: client.ts + one file per resource
    ├── components/
    │   ├── ui/                 # shadcn components (do not edit by hand unless needed)
    │   ├── <domain>/           # feature-scoped subcomponents (e.g. persona/*-form.tsx)
    │   └── component-name.tsx  # shared components derived from ./ui
    ├── contexts/               # pure UI contexts (e.g. theme.tsx)
    ├── hooks/                  # reusable React UI hooks
    ├── layouts/                # page layouts
    ├── lib/                    # Zod form schemas, pure helpers
    ├── pages/                  # route pages, one thin coordinator file per route
    │   └── <route-name>.tsx
    └── types.ts                # shared TypeScript domain types
```
