# Code Rules

## Packages

- Use `yarn` to install packages and `yarn dlx` to run one-off CLIs.
- Use `@/` alias for imports from `src/` and do not add ".js" or ".ts" suffix to the import path. Example: `import { Button } from "@/components/ui/button";`

## UI

- Use shadcn/ui components (Radix UI variant) first.
- If shadcn component is missing, install it: `yarn dlx shadcn@latest add <component>`. Do not hand-write it.
- If shadcn component exists, use it. Don't overwrite, except if you want to make adjustment manually.
- Use `lucide-react` for icons.
- Style with Tailwind classes. Write custom CSS only when Tailwind can't do it.
- Use motion for motion style, use it mindfully to add micro-interactions that enhance user experience.
- Make component reusable and composable.
- Prefer single component per file, unless the components are tightly coupled and small.

## Components

- Use named exports only. No default exports.
  ```tsx
  export function LoginForm() { ... }
  ```
- Name files in kebab-case: `login-form.tsx`, `data-helper.ts`.
- use <Button asChild> when wrapping a button with a <Link>, <a> or other component.

## Forms

- Use `react-hook-form` for form state.
- Use `zod` for validation, connected with `@hookform/resolvers/zod`.
- Add informative placeholder text to all inputs, use "\*\*\*\*" for password fields.

## State

- Prefer local state and server props (Inertia).
- Use `zustand` only for state that is truly global, change frequently, and shared across unrelated pages.

## Folder Structure

```
web/
├── css/
├── images/
└── src/
    ├── components/
    │   ├── ui/              # shadcn components (do not edit by hand unless needed)
    │   └── component-name.tsx  # components derived from ./ui
    ├── hooks/               # reusable React hooks
    ├── layouts/             # page layouts
    ├── lib/                 # reusable non-React functions
    ├── pages/               # pages, one file per route
    │   └── <route-name>.tsx
    types.ts               # shared TypeScript types
```
