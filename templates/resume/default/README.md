# Template contract

This bundle is a resume template. `template.json` names the entry file; the entry file
is filled by Jinja2 and compiled by Tectonic. Every other file is copied through
verbatim.

## Syntax

| Purpose | Write |
|---|---|
| A value | `\VAR{ resume.basics.name }` |
| A block | `\BLOCK{ for role in resume.experience }` … `\BLOCK{ endfor }` |
| A comment | `\#{ never reaches the PDF }` |

## In scope

`resume`, `job`, `persona`, `today`. Nothing else, and an undefined name is a hard
error, so a typo fails in the preview rather than rendering a silent blank.

## Rules worth knowing

**A LaTeX `%` comment is not a Jinja comment.** Jinja substitutes inside it. Never
put a delimiter in a `%` line, even as documentation — use `\#{ }` instead.

**Expressions cannot contain a closing brace**, because `}` ends the delimiter.

**Values are LaTeX-escaped automatically**, so an employer called `R&D Partners`
renders instead of breaking the document. Use `\VAR{ value|raw }` when you
genuinely want to emit TeX.

**Only the entry file is templated.** `.sty`, `.cls` and `\input`-ed files pass
through as-is. A section file that needs data gets it from a macro the entry file
defines first.

## Editing

`default` ships with the app and is editable in the browser. Imported bundles are
immutable: remove and re-import to change one.

## Field names that would be traps

Jinja resolves `thing.name` as an attribute before a dictionary key, so a field
called `items`, `keys`, `values`, `get` or `copy` would hand your template a bound
dictionary method instead of the data. The resume schema avoids all of them: a skills
group exposes **`skills`**, and an extra section exposes **`entries`**.

## A LaTeX trap worth knowing

A control word swallows the letters that follow it, so `\contactsep` immediately
followed by `Indonesian` is read as `\contactsepIndonesian` — undefined. Always
terminate a bare macro with braces: `\contactsep{}`. The *Preview* button exists
to catch exactly this.
