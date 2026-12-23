# Widgets for Vantage

Your app can put widgets on the Vantage desktop and phone home page. Add one file to your desk. There is nothing to register, no library to import, and no dependency on Vantage: without it, the file is ignored.

Apps can do more than widgets: search, media controls, sharing and links. See [APPS.md](APPS.md).

## Quick start

1. Create `vantage.json` at the top of your desk, next to `desk.docket-0`:

```json
{
  "widgets": [
    { "id": "status", "title": "My app", "data": "/apps/myapp/api/status" }
  ]
}
```

2. Make that URL return JSON:

```json
{ "value": "42", "label": "open tasks" }
```

3. `|commit` your desk. The user adds the widget from **Add widget** (right-click or long-press the desktop, or the control centre). Widgets are never added automatically.

Your desk needs `mar/json.hoon`, or the commit fails. Most desks have it; if not, copy it from `%base` or from this repo.

## The file

`vantage.json` has a `widgets` list with up to 12 entries:

| Field | | |
|---|---|---|
| `id` | required | Letters, numbers and dashes. Keep it stable: saved desktops refer to it. |
| `title` | required | Shown in the header and the Add widget menu. |
| `data` | one of these | A URL returning JSON, which Vantage draws. No front-end needed. |
| `url` | one of these | A page, shown in a frame. Draw whatever you like. |
| `width` | optional | Pixels on the desktop, 180 to 600. Default 280. Phones use the full width. |
| `height` | optional | `url` only: starting height, 40 to 1200. Default 160. |
| `refresh` | optional | `data` only: seconds between fetches, at least 10. Default 60. Nothing is fetched while Vantage is in the background. |

`data` and `url` must be paths on the same ship, starting with a single `/`. Suspended apps' widgets show as unavailable.

## Data widgets

Every field is optional. They are drawn in this order:

```json
{
  "value": "12.4",
  "label": "km this week",
  "tone": "ok",
  "text": "Two more runs to hit your goal.",
  "spark": [3, 5, 2, 8, 6, 9, 12],
  "rows": [
    { "label": "Monday", "value": "5.1 km" },
    { "label": "Overdue", "value": "2", "tone": "bad", "url": "/apps/myapp/overdue" }
  ],
  "buttons": [
    { "label": "Open", "url": "/apps/myapp" },
    { "label": "Start", "post": "/apps/myapp/api/start", "body": { "kind": "run" } }
  ]
}
```

- `value` is the big number or word; `label` sits beside it.
- `tone` colours a value: `ok`, `warn`, `bad` or `acc`.
- `spark` is a small line chart of numbers.
- `rows` shows up to 20. A row with a `url` can be tapped.
- A button has either a `url` to open, or a `post` path. `post` sends `body` as JSON and then fetches your data again.
- Everything is shown as plain text. HTML is not interpreted.

An agent scry works too, if it has a `%json` result: `"data": "/~/scry/myagent/status.json"`.

### Serving it from an agent

In a Gall agent that already handles HTTP with `/lib/server`:

```hoon
::  GET /apps/myapp/api/status
    [%apps %myapp %api %status ~]
  %-  give-simple-payload:app:server
  :-  eyre-id
  %-  json-response:gen:server
  %-  pairs:enjs:format
  :~  value+s+(scot %ud (lent tasks))
      label+s+'open tasks'
  ==
```

Check `authenticated.req` first if the data is private.

## Page widgets

Point `url` at any page your app serves. Two optional files make it match Vantage:

```html
<link rel="stylesheet" href="/apps/vantage/widget.css">
<body>
  <div class="row"><span class="big" id="n">–</span><span class="dim">open tasks</span></div>
  <button onclick="vantage.open('/apps/myapp')">Open</button>
  <script src="/apps/vantage/widget.js"></script>
  <script>
    const load = async () => { n.textContent = (await (await fetch('/apps/myapp/api/count')).json()).count; };
    vantage.on('refresh', load);
    load();
  </script>
</body>
```

**`widget.css`** gives you a transparent background, fonts, buttons, and the classes `big`, `lbl`, `dim`, `ok`, `warn`, `bad`, `acc`, `row` and `grow`. It sets the variables `--acc`, `--acc-rgb`, `--text`, `--text2`, `--dim`, `--faint`, `--ok`, `--warn`, `--bad`, `--line` and `--line2`. Use these rather than fixed colours, so your widget works in light mode too.

**`widget.js`** keeps those colours matched to the user's accent, sizes the widget to fit your page, and adds:

| | |
|---|---|
| `vantage.open(path)` | Open your app at `path` in a Vantage window. |
| `vantage.on('refresh', fn)` | The user pulled to refresh. |
| `vantage.on('theme', fn)` | The accent or the light/dark mode changed. The CSS variables are already updated; use this to redraw a canvas. `fn` gets `{ light }`, and `<html>` has the class `light` in light mode. |
| `vantage.inside` | `false` when the page is opened outside Vantage. |

Tips:

- Let the page's height follow its content. Avoid `height: 100%` or `100vh`, which stop it from being sized to fit.
- The page can be anywhere from about 180px to a full phone wide.
- The page stays loaded while other windows cover it, so keep timers slow.
- The widget is on your ship's own origin, so your app's API works with no extra login.

A complete example is the Calendar widget that ships with Vantage: [`desk/vantage.json`](../desk/vantage.json) and [`desk/web/widgets/calendar.html`](../desk/web/widgets/calendar.html).

## Checking your work

- Open `/apps/vantage/api/widgets` on your ship. Your desk should be listed with the contents of your file. If it's missing, the desk isn't running, the file isn't at the top of the desk, or its JSON doesn't parse.
- Explorer → your desk → Overview lists the widgets Vantage accepted, with a button to add each one.
- An entry with a bad `id`, no `title`, or a URL that isn't a local path is skipped, with a warning in the browser console.
- Vantage notices changes within about 90 seconds of a commit, or right away if you pull to refresh or reload.
