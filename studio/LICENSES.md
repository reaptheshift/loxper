# What Studio has from others

Studio itself is MIT (`LICENSE`). These came with their own licenses, and stay under them.

| What | Where | License |
|---|---|---|
| Schibsted Grotesk, Parkinsans, Onest | `app/fonts/`, `sample/fonts/` | SIL Open Font License 1.1, `OFL.txt` next to the fonts |
| [Phosphor](https://phosphoricons.com) icons | `app/icons.js` | MIT, Copyright (c) 2023 Phosphor Icons |
| [Simple Icons](https://simpleicons.org) 16.40.0: the icons of services, like Supabase and Resend | `app/questions/brands.js` | CC0 1.0 |
| [shadcn/ui](https://ui.shadcn.com), changed | `parts/components/ui/`, `parts/lib/utils.ts` | MIT, Copyright (c) 2023 shadcn |

**The services' icons are their owners' trademarks.** Studio shows one only next to that service's own name, to say which account or key is meant. It doesn't mean they work with Loxper or recommend it. `node scripts/brands.mjs --check` compares every icon with the source. A service without one there gets a plain icon for what it does.

React, Radix UI, Tailwind CSS, esbuild, Sonner and the small packages next to them are installed from npm, each with its own license.

## MIT, for Phosphor and shadcn/ui

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
