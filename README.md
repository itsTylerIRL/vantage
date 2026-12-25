# %vantage

**Install:** `|install ~nosfyl %vantage` in your dojo, or search ~nosfyl in Landscape.

A desktop for your Urbit ship. It combines a Landscape launcher, Hawk-style inspection and a modern desktop OS.

- **Windows**: every app runs in a window you can move, resize, minimize, maximize, full-screen or pop out. Drag a window to an edge to snap it to half the screen, a corner for a quarter, or the top to maximize.
- **Taskbar**: a start button (the launcher), pinned apps you can reorder by dragging, running windows, and show-desktop.
- **Header**: a menu for the focused app, search (Ctrl K), and a tray. In front of the tray runs the ship's log, one line at a time; click it for the rest. The tray holds blocked-kernel-update details, pals, a ship connection indicator with latency, notifications, a control centre and the clock, which opens a calendar and your world clocks.
- **Notifications**: live from %hark over an eyre channel. New ones pop up as banners (and as system notifications when Vantage is in the background, if you allow it). Unread counts show on taskbar and launcher icons. The notification center groups by app, with mark-read per item or app, per-app mute, and do not disturb.
- **Alerts when closed**: turn it on per device from the bell or Settings. Your ship sends the browser's push service (Google, Apple, Mozilla or Microsoft) an empty ping, and the device then reads the message from your ship. The service sees that a ping was sent and when, never what it's about. Off unless you turn it on. Needs https; on iPhone, add Vantage to the Home Screen first.
- **Updates**: apps updated over the air get a dot and a banner, with a "what changed" link to that revision's diff.
- **Messages**: a built-in messenger on Tlon's own agents (%chat, %channels, %activity, %groups, %contacts), so it stays in sync with the Tlon apps. It covers DMs, group DMs, and group chat, notebook and gallery channels. Features: threads, reactions, unread counts synced with Tlon, names and pictures from everyone's Tlon profile (a sigil if they have none) with a profile card, @mentions, sending pictures through your S3 bucket, quoted posts, quoting and editing messages, messages that show at once and can be sent again if they fail, drafts that wait for you, a line above what's new, an unread-only list, a button that takes you to new replies in threads, pins that keep a chat, channel or group on top (shared with the Tlon apps), a list you can hide, inline images and link previews, DM, group DM and group invites, group DMs you can name and add people to, joining, creating and leaving groups, banners for new messages, and alert levels per chat, group or DM (shared with the Tlon apps). Run your groups from it too: channels and who can read or write them, members, roles, requests, bans and privacy. **Vantage Chat** is an app of its own for the channel about Vantage, in a public group anyone can join. Pin any other conversation to Vantage and it gets an icon and a window of its own too. Any channel can be a widget on the desktop.
- **Pals**: who's online (via %vitals), `|hi`, browse their apps, or message them.
- **Launcher**: search across apps and system tools. Typing `~ship` browses that ship's published apps. Drag tiles to put them in your own order (on a phone: hold, then drag); the phone's home page shares it, and a tile's menu sorts them A–Z again. Drop one app right on another to make a folder, and drag it out to take it back. Hide apps you never open, and pick apps to open at login.
- **Explorer**: a Hawk-style inspector for every desk. Its tabs are overview (docket, source, hash, kelvin), agents, access (eyre bindings, publisher), a files browser with history, and a per-revision diff.
- **Editing files**: in Explorer's files tab you can edit, create, upload (or drop in), move, download and delete files on any desk. You see a diff before anything is committed. If the ship can't build the result, nothing changes and you get the error. It also refuses if the file changed since you opened it. Every save is a revision: restore one file from an older one, or undo a whole revision from History. `%base/sys` is off limits.
- **Terminal**: dojo in a window, over %herm. It opens its own session, so your real terminal isn't disturbed, and sessions keep running on the ship when you close the window. Phones get a row of tab, control and arrow keys.
- **Storage**: the S3 bucket Tlon uploads to (%storage). Browse, preview, upload, delete, copy links, switch buckets and edit the settings. Listing and deleting go through your ship, which only talks to the endpoint you set; uploads go straight from the browser, so the bucket's CORS rule must allow your ship's address (there's a button to copy one). Ships hosted by Tlon can't list their files.
- **ID**: your [%id](https://github.com/GlueWear/id) card by ~nolset (`|install ~nolset %id`). See your card, make lines public or private, look up other ships, and offer, accept or end exchanges. New offers show a banner. Editing the card and live passes open the ID app.
- **Visitor page**: a small public desktop at your ship's address for anyone who isn't you, with the apps, picture and words you choose, and up to four links to you elsewhere. It only ever gets a saved copy of those. Shared links show your name, status, bio and sigil.
- **App Center**: your apps as icons. Click to open; ••• or right-click for options, or an app's page with switches for running, updates, taskbar, launcher, login and notifications. Discover shows what other ships publish (%treaty), and the search covers both.
- **System Monitor**: identity, kernel, peers, desks, agents and latency. Memory shows the runtime's own report, with buttons for `|pack` and `|meld`.
- **Loading screens**: a start-up screen drawn by the page itself, and a scene (globe, ridges, radar or well) over each window until its app has loaded. They stand still when motion is off.
- **Light mode**: dark by default; switch in Settings or the quick panel. Apps that support both follow along (Chrome and Firefox).
- **Wallpaper**: animated contour lines, nothing, or your own picture from a file or your S3 bucket. It's kept on the ship, so every device shows it. Or shuffle a folder, from your bucket or this computer, with the theme's colour following each picture.
- **Widgets**: today's verse from ~paldev's %verse if you have it, clocks, ship vitals, notifications, notes, a calendar, and opt-in BTC/ETH (coingecko) and weather (open-meteo).
- **Widgets from other apps**: any app can offer its own by adding one file to its desk. See [docs/WIDGETS.md](docs/WIDGETS.md).
- **Apps that work together**: apps can show what's playing in the header, put what's inside them in search (Ctrl K), send things to people in Messages, and move between pages without reloading. A link to something in an app you have opens in your own copy. Shortwave does all of it. See [docs/APPS.md](docs/APPS.md).
- **Screensaver**: [Drift](https://github.com/nosfyl/drift) comes up when you've been away, or from the logo menu. Off until you pick a time in Settings; if you don't have Drift, Vantage offers to install it then. Other apps can offer one too.
- **Private by default**: Vantage only talks to your ship unless you turn on outside data or alerts when closed. App icons load from wherever each app hosts them. Fonts are bundled. Weather and markets stay off until you allow outside data, and weather has no default location.
- **Installable**: a web app manifest, so Chrome and Edge can install Vantage in its own window.
- **Home page**: Settings → Visitors serves Vantage at `/`, your ship's address. You land in Vantage, and visitors (including other ships signed in with their ship) see the page you choose: the login page, the visitor page, Hawk's public page `/-`, or any local path. Vantage checks every five minutes and takes `/` back if another app grabs it on reload. Turning it off gives `/` back to the app that had it.
- **Saved on the ship**: the whole desktop is stored in the agent, so it follows you between browsers. Each screen size keeps its own windows, window sizes and widget spots. Add `?nosave` to the URL to try things without saving.
- **Mobile**: a home page of apps and widgets, full-screen apps, and touch-sized controls. Long-press is right-click; tap a title bar for its menu, and pull down on the home page to refresh. Back closes one thing at a time. Long-press the home page to reorder or hide apps, system tools and widgets.

## Dev

```
./dev.sh            # rsync desk/ into the dev comet pier and |commit %vantage
```

First install on a ship: `|new-desk %vantage`, `|mount %vantage`, `./dev.sh`, `|install our %vantage`.

Shortcuts: Ctrl K opens the launcher. Alt Shift ←/→/↑/↓ snaps the focused window, Alt Shift W closes it, Alt Shift M minimizes it, and Esc closes the launcher or menus.
