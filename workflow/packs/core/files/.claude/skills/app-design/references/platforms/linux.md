# A Linux app

There's no single Linux look. **Choose one home first:** GNOME (the default of Ubuntu and Fedora) ★, or KDE when the audience uses it. A program for all of them on web technology follows `web.md`, plus the shortcuts and the window rules here.

**GNOME** (GTK 4 with libadwaita)
- **Font:** the system's (Adwaita Sans), through its text styles, no fixed sizes. No all caps, no italics. <!-- verified: https://developer.gnome.org/hig/guidelines/typography.html, 2026-12-25 -->
- **A header bar** instead of a menu bar: main actions on the left, the title or a view switcher in the middle, the main menu on the right with Preferences, Keyboard Shortcuts, Help and About. No Quit in it. <!-- verified: https://developer.gnome.org/hig/patterns/controls/menus.html, 2026-12-25 -->
- **Three to five views:** a view switcher, at the bottom when the window is narrow. More: a sidebar. <!-- verified: https://developer.gnome.org/hig/patterns/nav/view-switchers.html, 2026-12-25 -->
- **Dialogs:** Cancel first, then the action, named by what it does ("Save", not "OK"). **A toast with Undo is better than asking.** <!-- verified: https://developer.gnome.org/hig/patterns/feedback/dialogs.html, 2026-12-25 -->
- **Shortcuts:** Ctrl+Q quits, Ctrl+, preferences, F10 the menu, Ctrl+? all shortcuts.
- **Works at 1024×600,** and narrower when the window is resized. Light and dark follow the system.

**KDE** (Qt with Kirigami)
- A menu bar, or a menu button when there are about 15 commands or fewer. A toolbar under it. <!-- verified: https://develop.kde.org/hig/layout_and_nav/, 2026-12-25 -->
- Five places or fewer in a tab bar, more in a drawer. The system's font, colors and icons.

**Both:** the window's buttons are where the system puts them. Config and data go in the standard folders (`XDG_CONFIG_HOME`, `XDG_DATA_HOME`). Decide in planning how people install it: Flatpak ★, or the package of one distribution.
