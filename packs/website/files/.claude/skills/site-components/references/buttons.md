# Buttons and links

- **A link goes somewhere, a button does something.** `<a href>` for a page, an anchor, a phone number or a file; `<button type="button">` for everything that happens on the page. Never a `<div>`, never `<a href="#">`. One can look like the other; the element follows the job.
- **Every control has a name that says what happens.** Visible text is that name: "Book a call", not "Click here". Only an icon without text gets an `aria-label`. Don't put an `aria-label` on a control that already has text: it replaces what people see, and voice control stops finding it.
- **The pointer cursor is on everything that can be clicked** (the base styles do it).
- **Hover exists only for a mouse or trackpad** (the `hover` variant in `global.css`). On touch, the pressed state answers instead. Nothing important shows only on hover.
- **The timing comes from the tokens:** 150 ms for hover and press, with the soft ease-out. Animate `transform`, `opacity` and color only.
- **Hover goes darker,** and a dark button goes lighter. When the design has no hover states, add at most one idea of the brand's own (an arrow that moves 4 px, a color that fills from one side) and use it everywhere.
- **The second button is filled too,** in a quiet color. An outline next to a filled button is what every template does.
- **Sizes:** text 16 px (`md`, `lg`), 14 in the header (`sm`). `lg` is only for the first screen and the last call to action.
- At least 44 px high. One primary button per section, two buttons at most.
- A button that sends something says so while it works ("Sending…"), keeps its width and can't be pressed twice.
- A link that opens a new tab says so in its name. Only links to other sites do, and only when leaving would lose the visitor's work.

```astro file=src/components/ui/Button.astro
---
import type { HTMLAttributes } from 'astro/types';
import type { VariantProps } from 'tailwind-variants';
import { tv } from '@/lib/variants';

const button = tv({
  base: [
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-control text-center font-body',
    'transition-[background-color,color,translate] duration-hover ease-out-soft',
    'active:translate-y-px',
    'disabled:opacity-60 aria-disabled:opacity-60',
  ],
  variants: {
    variant: {
      primary: 'bg-accent text-on-accent hover:bg-accent-strong active:bg-accent-strong',
      secondary: 'bg-quiet text-ink hover:bg-quiet-strong active:bg-quiet-strong',
      link: 'text-accent underline decoration-1 underline-offset-4 hover:text-accent-strong hover:decoration-2',
    },
    size: { sm: 'px-4 text-small', md: 'px-6 text-control', lg: 'min-h-13 px-8 text-control' },
  },
  compoundVariants: [{ variant: 'link', class: 'px-0' }],
  defaultVariants: { variant: 'primary', size: 'md' },
});

type Props = VariantProps<typeof button> & { class?: string } & (
    ({ href: string } & Omit<HTMLAttributes<'a'>, 'href' | 'class'>) | ({ href?: undefined } & Omit<HTMLAttributes<'button'>, 'class'>)
  );

const { variant, size, class: className, ...rest } = Astro.props;
const classes = button({ variant, size, class: className });
---

{rest.href !== undefined ? (
  <a class={classes} {...rest}>
    <slot />
  </a>
) : (
  <button type="button" class={classes} {...rest}>
    <slot />
  </button>
)}
```

In Next.js the same variants go in `button.tsx` (shadcn's, restyled with the tokens, when the project has shadcn).
