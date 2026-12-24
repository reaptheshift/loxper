---
name: site-content
description: Where a website's texts live and how they reach the page - interface words, page copy, collections (posts, case studies, people), languages with translated addresses and one route table, content in files or in a cloud CMS behind one file, drafts, and writing rules. Load for tasks that add pages, texts, translations, a blog or a CMS.
---

# Site content

## Three homes for words

| Kind | Where | Example |
|---|---|---|
| **Interface words**: the same on many pages | `src/i18n/ui/<language>.ts` | "Open menu", "Send", "This field is required" |
| **A page's copy**: used once | `src/content/pages/<language>/<page>.ts` (or `.md`) | The home page's hero, its questions |
| **A collection**: many of the same shape | `src/content/<collection>/<language>/`, or the CMS | Posts, case studies, people, testimonials |

- **Each has a Zod schema.** The default language's interface file defines the type, and the other languages must have the same keys. A missing one is a type error.
- **A section's props are its schema.** Copy for a hero that has no button text doesn't build.
- Pages load the content and pass it down. Components never import it.

| Building | Read |
|---|---|
| A second language, addresses, the language switch, `hreflang` | `references/languages.md` |
| Content from a CMS | `references/cms.md` |

## Collections

Every entry has: `title`, `description` (search and share), `slug`, `status`, `publishedAt`, `updatedAt`, `image` with `alt`, and `translationKey`, the same in every language, which ties translations together.

**Status:** `draft` (visible locally and on staging, with a mark; never in a production build), `unlisted` (has an address, isn't listed, `noindex`, not in the sitemap), `published`.

Lists longer than about 12 get pages, each with its own address. A search on a content site: Pagefind, built after the site, no server.

## Writing

**Load the `copywriting` skill for every text, and `marketing` for a page that should bring customers.** On top of them:

- **The facts are the owner's.** Agents write drafts from what the owner gave and mark what they need: `TODO(owner): number of clients`. The launch check fails while a `TODO(owner)` is left.
- **Each language is written from the facts, not translated** from the other one. What isn't in English is a draft until the owner, or a person they name, has read it aloud and said yes: one item per language in `docs/plan/PREREQUISITES.md`, asked once, when whole pages can be read.
