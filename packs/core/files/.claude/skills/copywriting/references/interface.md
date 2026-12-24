# Words in an interface

As short as they can be and still clear. No exclamation marks, no greeting as a page title. Labels, headings and buttons have no period.

| Where | Rule | Good | Bad |
|---|---|---|---|
| **Page title** | What's on the page | "Invoices" | "Welcome back, Ana! 👋" |
| **Button** | A verb and its object. The same words in the dialog it opens and the message after it | "Send invoice" → "Invoice sent" | "Submit" → "Success!" |
| **Label** | Always visible. The placeholder is an example, never the label | Label "Phone", placeholder "064 123 4567" | Placeholder "Enter your phone" |
| **Hint** | Under the field, before the mistake happens | "At least 12 characters" | An error after sending |
| **Error** | What happened and how to fix it, next to the place. Never blames, never a code alone | "This card was declined. Try another one or call your bank." | "Error 402", "Invalid input" |
| **Empty** | What will be here, why it's empty, the one action | "No invoices yet. The first one takes two minutes." + "New invoice" | "No data" |
| **Nothing found** | What was searched, and the way out | "Nothing for 'Petrovic'. Clear the filter" | "No results" |
| **No access** | Who can give it | "Only admins see billing. Ask Marko Ilić for access." | "Forbidden" |
| **Confirming** | The question names the thing, the button repeats the action, the text says what's lost | "Delete invoice 2026-114?" · "Delete invoice" · "Keep it" | "Are you sure?" · "OK" · "Cancel" |
| **Done** | What happened, and undo when there is one | "Invoice moved to Paid. Undo" | "Operation successful" |
| **Waiting** | What's going on, when it takes over a second | "Sending to 214 people…" | "Loading…" |
| **Change in a number** | Compared to what | "+12% vs. November" | "+12%" |

- **Emails:** the subject says what happened ("Your booking for Friday at 10:00"). The first line is the point. One action. A person or an address to answer.
- **Sample data** looks like that business: real-sounding names, amounts and dates in the user's language.
- Dates, money and numbers in one format for the whole app, through `Intl`.
- Text that a person reads about themselves doesn't guess their gender, in any language.
