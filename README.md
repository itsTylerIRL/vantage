# %vantage

A desktop for your Urbit ship. It combines a Landscape launcher, Hawk-style inspection and a modern desktop OS.

- **Windows**: every app runs in a window you can move, resize, minimize, maximize, full-screen or pop out. Drag a window to an edge to snap it to half the screen, a corner for a quarter, or the top to maximize.
- **Taskbar**: a start button (the launcher), pinned apps you can reorder by dragging, running windows, and show-desktop.
- **Header**: a menu for the focused app, search (Ctrl K), and a tray. The tray holds an OTA warning, a ship connection indicator with latency, notifications (%hark), a control centre and world clocks.
- **Launcher**: search across apps and system tools. Typing `~ship` browses that ship's published apps.
- **Explorer**: a Hawk-style inspector for every desk. Its tabs are overview (docket, source, hash, kelvin), agents, access (eyre bindings, publisher), a files browser with history, and a per-revision diff.
- **App Center**: install, suspend, revive, pause or resume OTA, and uninstall. You can also browse what any ship publishes (%treaty).
- **System Monitor**: identity, kernel, peers, desks, agents and latency.
- **Widgets**: clocks, ship vitals, notifications, BTC/ETH (coingecko), weather (open-meteo) and notes.
- **Saved on the ship**: the whole desktop is stored in the agent, so it follows you between browsers. Add `?nosave` to the URL to try things without saving.
- **Mobile**: a fallback with a home grid, stacked widgets and full-screen apps.

## Dev

```
./dev.sh            # rsync desk/ into the dev comet pier and |commit %vantage
```

First install on a ship: `|new-desk %vantage`, `|mount %vantage`, `./dev.sh`, `|install our %vantage`.

Shortcuts: Ctrl K opens the launcher. Alt Shift ←/→/↑/↓ snaps the focused window, Alt Shift W closes it, Alt Shift M minimizes it, and Esc closes the launcher or menus.
