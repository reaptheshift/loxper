# An Android app

The same person and the same minute as on an iPhone, on a thousand kinds of screens. Material 3 gives the parts; **colors, corners and type from the brand keep it from looking like Google's.**

- **Font:** Roboto or the phone's own, or one sans-serif of the brand. Body 16 sp, second text 14, nothing under 12. Always `sp`: people enlarge text up to 200%, so test there. <!-- verified: https://developer.android.com/design/ui/mobile/guides/foundations/accessibility and https://developer.android.com/about/versions/14/features, 2026-12-25 -->
- **Navigation:** three to five places in a bar at the bottom. On a tablet or an open foldable the same places stand in a rail at the side, never at the bottom. <!-- verified: https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns, 2026-12-25 -->
- **Back always works,** by gesture and by button: it closes what's open, then goes one screen back, and shows where it leads while swiping. Never a trap, never "press again to exit".
- **Targets 48×48 dp,** also when the icon is smaller.
- **Edge to edge:** the background goes under the system's bars, nothing to tap does. New Android versions no longer let an app turn this off. <!-- verified: https://developer.android.com/about/versions/16/behavior-changes-16, 2026-12-25 -->
- **Widths:** under 600 dp a phone, 600 to 840 a small tablet, above that two panes. The window can be any size on large screens, and turning it can't be forbidden there. <!-- verified: https://developer.android.com/develop/ui/compose/layouts/adaptive/window-size-classes, 2026-12-25 -->
- **One floating button** at most, for the main action of that screen. A sheet from the bottom for choices. A snackbar says what happened, with Undo.
- **Dark follows the system.** Colors from the person's wallpaper (dynamic color) only when the brand can live with it: decide once.
- **An app for both phones:** one design for the content, each system's own back, bars, sheets, pickers and permissions.
