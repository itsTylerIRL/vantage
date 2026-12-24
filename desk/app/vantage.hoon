::  vantage: a desktop for your ship.
::
::  serves the desktop at /apps/vantage and the json it runs on.  the
::  page itself reads %docket, %hark and %treaty through eyre's scry
::  endpoint; everything here is what those don't offer: desk details,
::  clay history and files, ship vitals, the saved desktop layout, and
::  the actions (kiln, treaty, hark) that need a poke.  every route is
::  owner only.
::
::    GET   /api/layout              saved desktop (json) or null
::    POST  /api/layout              <- json, up to 256 kB
::    GET   /api/desks               every desk: docket, kiln, agents
::    GET   /api/desk/<d>            one desk in full (inspector)
::    GET   /api/tree/<d>[?rev=n]    its files
::    GET   /api/file/<d>/<path>     one file as text  [?rev=n]
::    GET   /api/raw/<d>/<path>      one file's bytes  [?rev=n]
::    GET   /api/history/<d>         its last 60 revisions
::    GET   /api/diff/<d>/<rev>      what changed in one revision
::    POST  /api/write/<d>           <- {base, files}: commit an edit (see +edit)
::    POST  /api/put/<d>/<path>?rev=n   <- bytes: commit one uploaded file
::    GET   /api/job/<id>            how that commit went
::    POST  /api/ship/<act>          pack meld mass
::    GET   /api/mass                the last memory report
::    POST  /api/s3                  <- {method, url}: list or delete in the
::                                   ship's own bucket, which browsers can't
::                                   unless the bucket allows it
::    GET   /api/widgets             widgets each running desk offers
::    GET   /api/vitals              ship, kernel, network, desks
::    POST  /api/kiln/<act>/<d>      suspend revive uninstall pause resume
::    POST  /api/install/<ship>/<d>  install a published desk
::    POST  /api/ally/<ship>         look up what a ship publishes
::    POST  /api/hark/seen           mark all notifications read
::    POST  /api/hi/<ship>           |hi, from the pals tray
::    GET   /api/alerts              the last 20 things worth a notification
::    GET   /api/push                browsers we wake when vantage is closed
::    POST  /api/push/<id>/<act>     on (<- {to, key, toks}) off test
::    GET   /api/wall                the desktop's picture
::    POST  /api/wall                <- the image, or nothing to remove it
::    GET   /api/front               what visitors may see
::    POST  /api/front               <- the same, or nothing to clear it
::    POST  /api/poster              <- the picture behind the visitors' page
::    GET   /api/root                whether we serve /, and who has it now
::    POST  /api/root                <- {on: bool, guest: '/path' or ''}
::
::    /logs, over an eyre channel  what arvo prints (dill's log stream), as
::                                   json strings, for the line in the header
::
::  serving /: when on, we bind / and keep it (other apps like %docket
::  take it back when they reload, so we check every five minutes).  you
::  are sent to /apps/vantage; anyone else to .guest, or to the login page.
::  when .guest is /apps/vantage/front, visitors get a small desktop of our
::  own, right at /: /web/front, showing only what's in .front.
::
/-  docket
/+  default-agent, dbug, server
|%
+$  versioned-state  $%(state-0 state-1 state-2 state-3 state-4 state-5)
+$  state-0
  $:  %0
      layout=(unit @t)
      paused=(map desk [=ship =desk])
  ==
+$  state-1
  $:  %1
      layout=(unit @t)
      ::  desks whose updates we paused, and where they synced from
      paused=(map desk [=ship =desk])
      root=?
      guest=@t
  ==
+$  state-2
  $:  %2
      layout=(unit @t)
      ::  desks whose updates we paused, and where they synced from
      paused=(map desk [=ship =desk])
      ::  serve / ?  where visitors go ('' is the login page), and which
      ::  app had / before us, to give it back when we stop
      root=?
      guest=@t
      prev=@tas
  ==
+$  state-3
  $:  %3
      layout=(unit @t)
      paused=(map desk [=ship =desk])
      root=?
      guest=@t
      prev=@tas
      ::  recent commits made from the page
      jobs=(map @ta job)
      ::  the last memory report, as json, and whether one is running
      mass=(unit [when=@da txt=@t])
      busy=?
  ==
+$  state-4
  $:  %4
      layout=(unit @t)
      paused=(map desk [=ship =desk])
      root=?
      guest=@t
      prev=@tas
      jobs=(map @ta job)
      mass=(unit [when=@da txt=@t])
      busy=?
      ::  browsers to wake when something happens, what happened lately, and
      ::  whether a wake-up is already on its way
      subs=(map @ta caller)
      alerts=(list alert)
      due=?
      ::  a picture to put behind the desktop
      backdrop=(unit [type=@t data=octs])
  ==
+$  state-5
  $:  %5
      layout=(unit @t)
      paused=(map desk [=ship =desk])
      root=?
      guest=@t
      prev=@tas
      jobs=(map @ta job)
      mass=(unit [when=@da txt=@t])
      busy=?
      subs=(map @ta caller)
      alerts=(list alert)
      due=?
      backdrop=(unit [type=@t data=octs])
      ::  the visitors' page: everything it may show, as json, and its picture.
      ::  a copy the owner made, so nothing else on the ship can end up there
      front=(unit @t)
      poster=(unit [type=@t data=octs])
  ==
::  a browser's push address, its public key, and passes it signed for us in
::  advance (each good between two unix times), so the ship holds no key.
::  .code: what the push service last said
+$  caller  [to=@t key=@t toks=(list [from=@ud til=@ud jwt=@t]) made=@da code=@ud]
+$  alert  [when=@da from=@tas what=json]
::  one file in a commit: new contents, contents from an old revision (of
::  itself or another file), or gone
+$  edit  [=path how=$%([%mime p=octs] [%from rev=@ud] [%copy rev=@ud src=path] [%del ~])]
::  a commit runs in its own event: if it can't build, that event fails and
::  the timer that started it brings back the reason
+$  job
  $:  when=@da
      =desk
      edits=(list edit)
      step=$%([%wait ~] [%ok ~] [%bad why=@t])
  ==
+$  card  card:agent:gall
::  path and ship, safe inside =,  enjs:format (which has gates of those names)
+$  fpath  path
::  mirror of $pike (sur/hood.hoon on %base)
+$  pike
  $:  sync=(unit [=ship =desk])
      hash=@uv
      zest=zest:clay
      wic=(set weft)
  ==
::  mirrors of %hark and %treaty pokes (sur/hark, sur/treaty on %landscape)
+$  seam  $%([%group flag=(pair ship term)] [%desk =desk] [%all ~])
+$  ally-diff  $%([%add =ship] [%del =ship])
--
::
%-  agent:dbug
=|  state-5
=*  state  -
^-  agent:gall
=<
|_  =bowl:gall
+*  this  .
    def   ~(. (default-agent this %|) bowl)
    hc    ~(. +> bowl)
::
++  on-init
  ^-  (quip card _this)
  :_  this
  [%pass /eyre/connect %arvo %e %connect [~ /apps/vantage] dap.bowl]~
::
++  on-save  !>(state)
++  on-load
  |=  old=vase
  ^-  (quip card _this)
  =/  o  !<(versioned-state old)
  =/  new=state-5
    ?-  -.o
      %5  o(busy |, due |)
      %4  [%5 layout.o paused.o root.o guest.o prev.o jobs.o mass.o | subs.o alerts.o | backdrop.o ~ ~]
      %3  [%5 layout.o paused.o root.o guest.o prev.o jobs.o mass.o | ~ ~ | ~ ~ ~]
      %2  [%5 layout.o paused.o root.o guest.o prev.o ~ ~ | ~ ~ | ~ ~ ~]
      %1  [%5 layout.o paused.o root.o guest.o %docket ~ ~ | ~ ~ | ~ ~ ~]
      %0  [%5 layout.o paused.o | '' %docket ~ ~ | ~ ~ | ~ ~ ~]
    ==
  :_  this(state new)
  %+  weld
    ^-  (list card)
    ?:  =(~ subs.new)  ~
    [%pass /push/check %arvo %b %wait (add now.bowl ~s10)]~
  ^-  (list card)
  ?.  root.new  ~
  :~  [%pass /eyre/root %arvo %e %connect [~ /] dap.bowl]
      [%pass /root/check %arvo %b %wait (add now.bowl ~m5)]
  ==
::
++  on-poke
  |=  [=mark =vase]
  ^-  (quip card _this)
  ?.  ?=(%handle-http-request mark)  (on-poke:def mark vase)
  =+  !<([eyre-id=@ta req=inbound-request:eyre] vase)
  =^  cards  state  (handle:hc eyre-id req)
  [cards this]
::
++  on-watch
  |=  =path
  ^-  (quip card _this)
  ?:  ?=([%http-response @ ~] path)  `this
  ?>  =(our.bowl src.bowl)
  ?:  ?=([%ping ~] path)  `this  ::  a page asking if its stream still works
  ?.  ?=([%logs ~] path)  (on-watch:def path)
  :_  this
  [%pass /logs %arvo %d %logs `~]~
::
++  on-agent
  |=  [=wire =sign:agent:gall]
  ^-  (quip card _this)
  ?:  ?=([%watch @ ~] wire)
    ?-  -.sign
      %poke-ack   `this
      %watch-ack  ~?(?=(^ p.sign) [dap.bowl %watch-refused wire] `this)
      %kick       [(watches:hc ~) this]
      %fact
    =^  cards  state  (heard:hc i.t.wire cage.sign)
    [cards this]
    ==
  ?.  ?=(%poke-ack -.sign)  (on-agent:def wire sign)
  ~?  ?=(^ p.sign)  [dap.bowl %poke-failed wire]
  `this
::
++  on-arvo
  |=  [=wire =sign-arvo]
  ^-  (quip card _this)
  ?+  wire  (on-arvo:def wire sign-arvo)
    [%eyre *]  `this
  ::
      [%commit @ ~]
    ?.  ?=([%behn %wake *] sign-arvo)  `this
    =/  j  (~(get by jobs) i.t.wire)
    ?~  j  `this
    ?.  ?=(%wait -.step.u.j)  `this
    ?^  error.sign-arvo
      =/  why  (tang-text:hc u.error.sign-arvo)
      `this(jobs (~(put by jobs) i.t.wire u.j(edits ~, step [%bad why])))
    :-  [%pass /info/[i.t.wire] %arvo %c %info desk.u.j %& (turn edits.u.j (edit-miso:hc desk.u.j))]~
    this(jobs (~(put by jobs) i.t.wire u.j(edits ~, step [%ok ~])))
  ::
      [%mass ~]
    ?.  ?=([%dill %meme *] sign-arvo)  `this
    `this(busy |, mass `[now.bowl (en:json:html (quacs-json:hc p.sign-arvo))])
  ::
  ::  dill printed something: tell the pages, or stop listening if there are
  ::  none.  this must not crash: the crash would be printed, and come back here
  ::
      [%logs ~]
    ?.  ?=([%dill %logs *] sign-arvo)  `this
    :_  this
    ?.  (lien ~(val by sup.bowl) |=([@ p=path] =(/logs p)))
      [%pass /logs %arvo %d %logs ~]~
    =/  txt  (mule |.((told-text:hc told.sign-arvo)))
    ?:  ?=(%| -.txt)  ~
    [%give %fact ~[/logs] %json !>(`json`s+p.txt)]~
  ::
  ::  the bucket answered: pass it on to the page that asked
  ::
      [%s3 @ ~]
    ?.  ?=([%iris %http-response *] sign-arvo)  `this
    =/  res  client-response.sign-arvo
    ?:  ?=(%progress -.res)  `this
    :_  this
    %+  give-simple-payload:app:server  i.t.wire
    ^-  simple-payload:http
    ?:  ?=(%cancel -.res)  [[502 ~] ~]
    :-  [status-code.response-header.res ~[['content-type' 'text/plain'] ['cache-control' 'no-store']]]
    ?~(full-file.res ~ `data.u.full-file.res)
  ::
  ::  now and then: still listening to the apps that announce things?
  ::
      [%push %check ~]
    ?:  =(~ subs)  `this
    :_  this
    [[%pass /push/check %arvo %b %wait (add now.bowl ~m30)] (watches:hc ~)]
  ::
  ::  something happened a moment ago: wake every browser that asked
  ::
      [%push %send ~]
    :_  this(due |)
    (murn ~(tap by subs) |=([id=@ta s=caller] (wake:hc id s)))
  ::
  ::  what a push service said.  gone means the browser unsubscribed
  ::
      [%push %to @ ~]
    ?.  ?=([%iris %http-response %finished *] sign-arvo)  `this
    =/  code  status-code.response-header.client-response.sign-arvo
    =/  s  (~(get by subs) i.t.t.wire)
    ?~  s  `this
    ?:  |(=(404 code) =(410 code))  `this(subs (~(del by subs) i.t.t.wire))
    `this(subs (~(put by subs) i.t.t.wire u.s(code code)))
  ::
  ::  every five minutes while we serve /: if someone else took it, take it back
  ::
      [%root %check ~]
    ?.  root  `this
    :_  this
    :-  [%pass /root/check %arvo %b %wait (add now.bowl ~m5)]
    ?:  has-root:hc  ~
    [%pass /eyre/root %arvo %e %connect [~ /] dap.bowl]~
  ==
::
++  on-peek
  |=  =path
  ^-  (unit (unit cage))
  ?+  path  (on-peek:def path)
    [%x %widgets ~]  ``json+!>(widgets-json:hc)
  ==
++  on-leave  on-leave:def
++  on-fail   on-fail:def
--
::
::  helper core
::
|_  =bowl:gall
::  +bp: scry path /our/[desk-or-agent]/now/...
::
++  bp
  |=  [d=@tas p=path]
  ^-  path
  [(scot %p our.bowl) d (scot %da now.bowl) p]
::  +dp: a desk at a revision (or now)
::
++  dp
  |=  [d=desk rev=(unit @ud)]
  ^-  path
  ~[(scot %p our.bowl) d ?~(rev (scot %da now.bowl) (scot %ud u.rev))]
::
++  running
  |=  dap=term
  ^-  ?
  .^(? %gu (bp dap /$))
::
::  +watches: listen to %activity and %hark, unless we already do.  only
::  while some browser wants waking
::
++  watches
  |=  ~
  ^-  (list card)
  ?:  =(~ subs)  ~
  %+  murn
    `(list [app=@tas =path])`~[[%activity /v4/notifications] [%hark /ui]]
  |=  [app=@tas =path]
  ^-  (unit card)
  ?:  (~(has by wex.bowl) [/watch/[app] our.bowl app])  ~
  ?.  (running app)  ~
  `[%pass /watch/[app] %agent [our.bowl app] %watch path]
::  +heard: one of them announced something.  the app's own desk knows how to
::  turn it into json, so we don't depend on its types
::
++  heard
  |=  [app=@ta =cage]
  ^-  (quip card state-5)
  =/  desk  ?:(=(%activity app) %groups %landscape)
  =/  j
    %-  mule  |.
    =/  =tube:clay  .^(tube:clay %cc (bp desk /[p.cage]/json))
    !<(json (tube q.cage))
  ?:  ?=(%| -.j)  ~&([dap.bowl %cannot-read p.cage] `state)
  ?.  |(=(%activity app) ?=([%o [[%add-yarn *] *]] p.j))  `state
  ?:  (hushed app p.j)  `state
  =.  alerts  (scag 20 `(list alert)`[[now.bowl app p.j] alerts])
  ?:  due  `state
  :_  state(due &)
  [%pass /push/send %arvo %b %wait (add now.bowl ~s1)]~
::  +hushed: do not disturb, or an app muted in vantage
::
++  hushed
  |=  [app=@ta j=json]
  ^-  ?
  =/  r
    %-  mule  |.
    =/  l=json  (need (de:json:html (need layout)))
    ?>  ?=([%o *] l)
    =/  p  (~(got by p.l) 'prefs')
    ?>  ?=([%o *] p)
    ?:  =([~ %b &] (~(get by p.p) 'dnd'))  &
    =/  m  (~(get by p.p) 'muted')
    ?.  ?=([~ %a *] m)  |
    =/  who=@t
      ?:  =(%activity app)  'sys:messages'
      %.  j
      =,  dejs:format
      (ot ~[add-yarn+(ot ~[yarn+(ot ~[rope+(ot ~[desk+so])])])])
    (lien p.u.m |=(x=json =([%s who] x)))
  ?:(?=(%| -.r) | p.r)
::  +wake: an empty push.  it says only that something happened; the browser
::  then asks us what
::
++  wake
  |=  [id=@ta s=caller]
  ^-  (unit card)
  =/  sec=@ud  (unt:chrono:userlib now.bowl)
  =/  ok  (skim toks.s |=([from=@ud til=@ud @] &((lte from sec) (gth til sec))))
  ?~  ok  ~
  =/  heads
    :~  ['TTL' '86400']
        ['Urgency' 'high']
        ['Authorization' (rap 3 'vapid t=' jwt.i.ok ', k=' key.s ~)]
    ==
  :-  ~
  :*  %pass  /push/to/[id]  %arvo  %i
      %request  [%'POST' (keep-escapes to.s) heads `[0 '']]  *outbound-config:iris
  ==
::  +push-host: the browsers' own push services, and nowhere else
::
++  push-host
  |=  url=@t
  ^-  ?
  =/  u  (de-purl:html url)
  ?~  u  |
  ?.  p.p.u.u  |
  ?^  q.p.u.u  |
  =*  h  r.p.u.u
  ?.  ?=(%& -.h)  |
  ?|  ?=([%com %googleapis %fcm *] p.h)
      ?=([%com %apple %push *] p.h)
      ?=([%com %mozilla %services %push *] p.h)
      ?=([%com %windows %notify *] p.h)
  ==
::
++  respond
  |=  [type=@t =octs]
  ^-  simple-payload:http
  [[200 ~[['content-type' type] ['cache-control' 'no-cache']]] `octs]
::
++  file
  |=  =path
  ^-  octs
  (as-octs:mimes:html .^(@t %cx (bp q.byk.bowl path)))
::
++  jr  |=(j=json (json-response:gen:server j))
::
::  +manifest: lets browsers install vantage as its own app window
::
++  manifest
  ^-  @t
  '''
  {"name":"Vantage","short_name":"Vantage","description":"A desktop for your ship",
   "start_url":"/apps/vantage/","scope":"/apps/vantage/","display":"standalone",
   "background_color":"#000000","theme_color":"#000000",
   "icons":[{"src":"/apps/vantage/icon-192.png","sizes":"192x192","type":"image/png","purpose":"any maskable"},
            {"src":"/apps/vantage/icon-512.png","sizes":"512x512","type":"image/png","purpose":"any maskable"},
            {"src":"/apps/vantage/icon.svg","sizes":"any","type":"image/svg+xml"}]}
  '''
::
++  status
  |=  code=@ud
  ^-  simple-payload:http
  [[code ~] ~]
::
::  +handle: route one request
::
++  handle
  |=  [eyre-id=@ta req=inbound-request:eyre]
  ^-  (quip card state-5)
  =/  give
    |=  p=simple-payload:http
    ^-  (list card)
    (give-simple-payload:app:server eyre-id p)
  =/  rl  (parse-request-line:server url.request.req)
  =/  site=(list @t)
    ?.  ?=([%apps %vantage *] site.rl)  ~
    t.t.site.rl
  =?  site  =(site ~[''])  ~
  ?.  ?=([%apps %vantage *] site.rl)  (home give req rl)
  ::  the install manifest, icons and fonts are public: browsers fetch the
  ::  manifest without cookies, and none of it says anything about the ship
  ?+    site
    ?.  authenticated.req
      [(give (login-redirect:gen:server request.req)) state]
    (private give eyre-id req rl site)
  ::
      ::  the visitors' page. its code is public; what it shows is served once the
      ::  owner turns it on, and to the owner before that
      ::
      [%front ~]
    ?:  =([~ %js] ext.rl)   [(give (respond 'text/javascript' (file /web/front/js))) state]
    ?:  =([~ %css] ext.rl)  [(give (respond 'text/css' (file /web/front/css))) state]
    ?.  |(visible authenticated.req)
      [(give (login-redirect:gen:server request.req)) state]
    ?+    ext.rl  [(give not-found:gen:server) state]
        ~          [(give (front-page req)) state]
        [~ %png]   [(give front-card) state]
        [~ %json]  [(give (respond 'application/json' (as-octs:mimes:html (fall front '{}')))) state]
        [~ %jpg]
      :_  state
      %-  give
      ?~  poster  not-found:gen:server
      [[200 ~[['content-type' type.u.poster] ['cache-control' 'public, max-age=31536000'] ['x-content-type-options' 'nosniff']]] `data.u.poster]
    ==
      [%wall ~]  [(give (respond 'text/javascript' (file /web/wall/js))) state]
      [%manifest ~]  [(give (respond 'application/manifest+json' (as-octs:mimes:html manifest))) state]
      [%icon ~]      [(give (respond 'image/svg+xml' (file /web/icon/svg))) state]
      [%icon-192 ~]  [(give (respond 'image/png' (file /web/icon-192/png))) state]
      [%icon-512 ~]  [(give (respond 'image/png' (file /web/icon-512/png))) state]
      [%fonts @ ~]
    =/  n  (slaw %tas i.t.site)
    =/  pax=path  ?~(n /web/fonts/x/woff2 /web/fonts/[u.n]/woff2)
    ?.  &(?=(^ n) .^(? %cu (bp q.byk.bowl pax)))
      [(give not-found:gen:server) state]
    :_  state
    %-  give
    :-  [200 ~[['content-type' 'font/woff2'] ['cache-control' 'public, max-age=604800']]]
    `.^(octs %cx (bp q.byk.bowl pax))
  ==
::
::  +home: a request for / (or anything unbound beneath it) while we hold /
::
++  home
  |=  $:  give=$-(simple-payload:http (list card))
          req=inbound-request:eyre
          rl=request-line:server
      ==
  ^-  (quip card state-5)
  :_  state
  %-  give
  ?.  |(=(~ site.rl) =(~[''] site.rl))  not-found:gen:server
  ?:  authenticated.req  (redirect:gen:server '/apps/vantage/')
  ?:  visible  (front-page req)
  ?:  |(=('' guest) =('/apps/vantage/front' guest))  (redirect:gen:server '/~/login?redirect=/apps/vantage/')
  (redirect:gen:server guest)
::  +visible: are visitors sent to our own page, and is there anything on it?
::
++  visible  &(root =('/apps/vantage/front' guest) ?=(^ front))
::  +front-text: a line of text the owner saved for visitors, or ''
::
++  front-text
  |=  k=@t
  ^-  @t
  =/  j=(unit json)  ?~(front ~ (de:json:html u.front))
  ?.  ?=([~ %o *] j)  ''
  =/  v  (~(get by p.u.j) k)
  ?.(?=([~ %s *] v) '' p.u.v)
::  +front-card: the sigil as a png, for link previews (they don't draw svg)
::
++  front-card
  ^-  simple-payload:http
  =/  c  (front-text 'card')
  =/  pre  'data:image/png;base64,'
  ?.  =(pre (end [3 22] c))  not-found:gen:server
  =/  o  (de:base64:mimes:html (rsh [3 22] c))
  ?~  o  not-found:gen:server
  [[200 ~[['content-type' 'image/png'] ['cache-control' 'public, max-age=31536000'] ['x-content-type-options' 'nosniff']]] `u.o]
::  +front-page: the visitors' page. sites that preview links read only this
::  html, so the name, status, bio and sigil go in its head
::
++  front-page
  |=  req=inbound-request:eyre
  ^-  simple-payload:http
  =/  src=tape  (trip .^(@t %cx (bp q.byk.bowl /web/front/html)))
  =/  us=tape   (scow %p our.bowl)
  =/  esc
    |=  t=@t
    ^-  tape
    %-  zing
    %+  turn  (trip t)
    |=  c=@tD
    ^-  tape
    ?:  =('&' c)  "&amp;"
    ?:  =('<' c)  "&lt;"
    ?:  =('>' c)  "&gt;"
    ?:  =('"' c)  "&quot;"
    ~[c]
  =/  fill
    |=  t=tape
    ^-  tape
    =/  i  (find "~SHIP" t)
    ?~  i  t
    :(weld (scag u.i t) us $(t (slag (add 5 u.i) t)))
  =/  tag  |=([k=tape v=tape] ^-(tape "<meta {k} content=\"{v}\">\0a"))
  =/  name=tape    =/(n (esc (front-text 'name')) ?~(n us n))
  =/  status=tape  (esc (front-text 'status'))
  =/  about=tape   (esc (front-text 'about'))
  =/  desc=tape
    ?~  status  about
    ?~  about   status
    :(weld status "\0a" about)
  =/  accent=tape  =/(a (esc (front-text 'accent')) ?~(a "#000000" a))
  ::  previews want full addresses: the one the owner saved from, or else
  ::  the one asked for
  ::
  =/  base=tape
    =/  at  (esc (front-text 'at'))
    ?^  at  at
    =/  host  (get-header:http 'host' header-list.request.req)
    ?~  host  ""
    (weld ?:(secure.req "https://" "http://") (esc u.host))
  =/  card  (front-text 'card')
  =/  head=tape
    ;:  weld
      "<title>{name}</title>\0a"
      (tag "name=\"theme-color\"" accent)
      (tag "property=\"og:type\"" "website")
      (tag "property=\"og:title\"" name)
      (tag "property=\"og:site_name\"" us)
      (tag "property=\"og:url\"" (weld base "/"))
      (tag "name=\"twitter:card\"" "summary")
      ?~  desc  ""
      (weld (tag "name=\"description\"" desc) (tag "property=\"og:description\"" desc))
      ?:  =('' card)  ""
      %+  weld
        (tag "property=\"og:image\"" "{base}/apps/vantage/front.png?v={(a-co:co (mug card))}")
      %+  weld
        (tag "property=\"og:image:width\"" ?:(=('y' (front-text 'wide')) "1024" "512"))
      (tag "property=\"og:image:height\"" "512")
    ==
  =/  i  (find "~META" src)
  %+  respond  'text/html; charset=utf-8'
  %-  as-octt:mimes:html
  ?~  i  (fill src)
  :(weld (fill (scag u.i src)) head (fill (slag (add 5 u.i) src)))
::  +has-root: is / bound to us right now?
::
++  has-root
  ^-  ?
  =/  r  (mule |.(.^((list [binding:eyre duct action:eyre]) %e (bp %bindings ~))))
  ?:  ?=(%| -.r)  |
  %+  lien  p.r
  |=  [b=binding:eyre * a=action:eyre]
  &(=(~ site.b) =(~ path.b) ?=([%app %vantage] a))
::  +root-owner: which app serves / now
::
++  root-owner
  ^-  @t
  =/  r  (mule |.(.^((list [binding:eyre duct action:eyre]) %e (bp %bindings ~))))
  ?:  ?=(%| -.r)  ''
  =/  hit  (skim p.r |=([b=binding:eyre * *] &(=(~ site.b) =(~ path.b))))
  ?~  hit  ''
  =*  a  +>.i.hit
  ?:  ?=(%app -.a)  app.a
  (crip "{<-.a>}")
::  +has-hawk: does something serve a public page at /- (hawk does)
::
++  has-hawk
  ^-  ?
  =/  r  (mule |.(.^((list [binding:eyre duct action:eyre]) %e (bp %bindings ~))))
  ?:  ?=(%| -.r)  |
  (lien p.r |=([b=binding:eyre * *] &(=(~ site.b) =(/'-' path.b))))
::
++  private
  |=  $:  give=$-(simple-payload:http (list card))
          eyre-id=@ta
          req=inbound-request:eyre
          rl=request-line:server
          site=(list @t)
      ==
  ^-  (quip card state-5)
  ?+    site  [(give not-found:gen:server) state]
      ~           [(give (respond 'text/html' (file /web/index/html))) state]
      [%app ~]    [(give (respond 'text/javascript' (file /web/app/js))) state]
      [%style ~]  [(give (respond 'text/css' (file /web/style/css))) state]
      [%messages ~]  [(give (respond 'text/javascript' (file /web/messages/js))) state]
      [%manage ~]    [(give (respond 'text/javascript' (file /web/manage/js))) state]
      ::  for widget pages: the look, and the line back to vantage
      ::
      [%widget ~]
    ?:  =([~ %css] ext.rl)
      [(give (respond 'text/css' (file /web/widget/css))) state]
    [(give (respond 'text/javascript' (file /web/widget/js))) state]
      [?(%settings %visitors %center %terminal %storage %idcard %files %feed %push %sw) ~]
    [(give (respond 'text/javascript' (file /web/[i.site]/js))) state]
      [%widgets %calendar ~]
    [(give (respond 'text/html' (file /web/widgets/calendar/html))) state]
      ::  draws sigils; big and never changes, so let browsers keep it
      ::
      [%sigil ~]
    :_  state
    %-  give
    [[200 ~[['content-type' 'text/javascript'] ['cache-control' 'private, max-age=31536000']]] `(file /web/sigil/js)]
      [%api *]
    =/  rev=(unit @ud)
      =/  a  (skim args.rl |=([k=@t v=@t] =('rev' k)))
      ?~  a  ~
      (rush value.i.a dem)
    (api give eyre-id req t.site rev ext.rl)
  ==
::
::  +api: json endpoints and actions
::
++  api
  |=  $:  give=$-(simple-payload:http (list card))
          eyre-id=@ta
          req=inbound-request:eyre
          pax=(list @t)
          rev=(unit @ud)
          ext=(unit @ta)
      ==
  ^-  (quip card state-5)
  =/  get=?  ?=(%'GET' method.request.req)
  =/  post=?  ?=(%'POST' method.request.req)
  =/  nope  [(give (status 400)) state]
  ?+    pax  [(give not-found:gen:server) state]
      [%layout ~]
    ?:  get
      :_  state
      (give (respond 'application/json' (as-octs:mimes:html ?~(layout 'null' u.layout))))
    ?.  post  [(give (status 405)) state]
    =/  body  body.request.req
    ?~  body  nope
    ?.  (lte p.u.body 262.144)  [(give (status 413)) state]
    ?~  (de:json:html q.u.body)  nope
    [(give (status 204)) state(layout `q.u.body)]
  ::
      [%root ~]
    ?:  get
      :_  state
      %-  give  %-  jr
      %-  pairs:enjs:format
      :~  on+b+root
          guest+s+guest
          held+b+has-root
          owner+s+root-owner
          hawk+b+has-hawk
          prev+s+prev
      ==
    ?.  post  [(give (status 405)) state]
    =/  body  body.request.req
    ?~  body  nope
    =/  j  (de:json:html q.u.body)
    ?~  j  nope
    =/  p
      %.  u.j
      (ot:dejs-soft:format ~[on+bo:dejs-soft:format guest+so:dejs-soft:format])
    ?~  p  nope
    =/  [on=? gu=@t]  u.p
    ::  visitors go to a local path only, never off-site
    ?.  |(=('' gu) &(=('/' (end 3 gu)) !=('//' (end [3 2] gu))))  nope
    ::  remember who had / so we can give it back
    =/  was=@t  root-owner
    =?  prev  &(on !root !=('' was) !=('vantage' was))  `@tas`was
    =/  cards=(list card)
      ?:  &(on !root)
        :~  [%pass /eyre/root %arvo %e %connect [~ /] dap.bowl]
            [%pass /root/check %arvo %b %wait (add now.bowl ~m5)]
        ==
      ?:  &(!on root)
        ::  eyre routes a binding to whichever app it names: hand / back
        ?:  &(!=(%$ prev) (running prev))
          [%pass /eyre/root %arvo %e %connect [~ /] prev]~
        [%pass /eyre/root %arvo %e %disconnect [~ /]]~
      ?:  &(on !has-root)
        [%pass /eyre/root %arvo %e %connect [~ /] dap.bowl]~
      ~
    [(weld cards (give (status 204))) state(root on, guest gu)]
  ::
      [%desks ~]   [(give (jr desks-json)) state]
      [%vitals ~]  [(give (jr vitals-json)) state]
      [%widgets ~]  [(give (jr widgets-json)) state]
  ::
  ::  what happened lately, newest first
  ::
      [%alerts ~]
    :_  state
    %-  give  %-  jr
    :-  %a
    %+  turn  alerts
    |=  a=alert
    %-  pairs:enjs:format
    ~[at+(time:enjs:format when.a) from+s+from.a what+what.a]
  ::
      [%push ~]
    ::  the browsers that get woken
    :_  state
    %-  give  %-  jr
    %-  pairs:enjs:format
    %+  turn  ~(tap by subs)
    |=  [id=@ta s=caller]
    :-  id
    %-  pairs:enjs:format
    :~  made+(time:enjs:format made.s)
        code+(numb:enjs:format code.s)
        til+(numb:enjs:format (roll toks.s |=([[@ til=@ud @] m=@ud] (max til m))))
    ==
  ::
      [%push @ ?(%on %off %test) ~]
    ?.  post  [(give (status 405)) state]
    =/  id  i.t.pax
    ?.  ((sane %ta) id)  nope
    ?:  ?=(%off i.t.t.pax)  [(give (status 204)) state(subs (~(del by subs) id))]
    ?:  ?=(%test i.t.t.pax)
      =/  s  (~(get by subs) id)
      =/  c  ?~(s ~ (wake id u.s))
      ?~  c  [(give (status 409)) state]
      [[u.c (give (status 204))] state]
    ?~  body.request.req  nope
    ?:  (gth p.u.body.request.req 262.144)  [(give (status 413)) state]
    =/  p
      %-  mule  |.
      %.  (need (de:json:html q.u.body.request.req))
      =,  dejs:format
      (ot ~[to+so key+so toks+(ar (at ~[ni ni so]))])
    ?:  ?=(%| -.p)  nope
    =/  [to=@t key=@t toks=(list [from=@ud til=@ud jwt=@t])]  p.p
    ?.  (push-host to)  [(give (status 403)) state]
    =/  first  =(~ subs)
    =.  subs  (~(put by subs) id [to key toks now.bowl 0])
    :_  state
    %+  weld  (give (status 204))
    ?.  first  (watches ~)
    [[%pass /push/check %arvo %b %wait (add now.bowl ~m30)] (watches ~)]
  ::
  ::  the desktop's picture
  ::
      [%wall ~]
    ?:  get
      :_  state
      %-  give
      ?~  backdrop  not-found:gen:server
      [[200 ~[['content-type' type.u.backdrop] ['cache-control' 'private, max-age=31536000']]] `data.u.backdrop]
    ?.  post  [(give (status 405)) state]
    ?~  body.request.req  [(give (status 204)) state(backdrop ~)]
    ?:  (gth p.u.body.request.req 6.291.456)  [(give (status 413)) state]
    =/  type  (fall (get-header:http 'content-type' header-list.request.req) '')
    ?.  ?=(?(%'image/jpeg' %'image/png' %'image/webp') type)  [(give (status 415)) state]
    [(give (status 204)) state(backdrop `[type u.body.request.req])]
  ::
  ::  what visitors get to see: all of it, and nothing that isn't in here
  ::
      [%front ~]
    ?:  get  [(give (respond 'application/json' (as-octs:mimes:html (fall front 'null')))) state]
    ?.  post  [(give (status 405)) state]
    ?~  body.request.req  [(give (status 204)) state(front ~)]
    ?:  (gth p.u.body.request.req 524.288)  [(give (status 413)) state]
    =/  j  (de:json:html q.u.body.request.req)
    ?.  ?=([~ %o *] j)  nope
    [(give (status 204)) state(front `(en:json:html u.j))]
  ::
      [%poster ~]
    ?.  post  [(give (status 405)) state]
    ?~  body.request.req  [(give (status 204)) state(poster ~)]
    ?:  (gth p.u.body.request.req 6.291.456)  [(give (status 413)) state]
    =/  type  (fall (get-header:http 'content-type' header-list.request.req) '')
    ?.  ?=(?(%'image/jpeg' %'image/png' %'image/webp') type)  [(give (status 415)) state]
    [(give (status 204)) state(poster `[type u.body.request.req])]
  ::
      [%desk @ ~]
    =/  d  (slaw %tas i.t.pax)
    ?~  d  nope
    [(give (jr (desk-json u.d))) state]
  ::
      [%tree @ ~]
    =/  d  (slaw %tas i.t.pax)
    ?~  d  nope
    =/  r  (mule |.((tree-json u.d rev)))
    ?:  ?=(%| -.r)  [(give not-found:gen:server) state]
    [(give (jr p.r)) state]
  ::
      [%history @ ~]
    =/  d  (slaw %tas i.t.pax)
    ?~  d  nope
    [(give (jr (history-json u.d))) state]
  ::
      [%diff @ @ ~]
    =/  d  (slaw %tas i.t.pax)
    =/  n  (rush i.t.t.pax dem)
    ?.  &(?=(^ d) ?=(^ n))  nope
    =/  r  (mule |.((diff-json u.d u.n)))
    ?:  ?=(%| -.r)  [(give not-found:gen:server) state]
    [(give (jr p.r)) state]
  ::
      [%file @ ^]
    =/  d  (slaw %tas i.t.pax)
    =/  fp  (file-path t.t.pax ext)
    ?.  &(?=(^ d) ?=(^ fp))  nope
    =/  r  (mule |.((file-json u.d rev u.fp)))
    ?:  ?=(%| -.r)  [(give not-found:gen:server) state]
    [(give (jr p.r)) state]
  ::
      [%raw @ ^]
    =/  d  (slaw %tas i.t.pax)
    =/  fp  (file-path t.t.pax ext)
    ?.  &(?=(^ d) ?=(^ fp))  nope
    =/  r  (mule |.(.^(* %cx (weld (dp u.d rev) u.fp))))
    ?:  ?=(%| -.r)  [(give not-found:gen:server) state]
    ?@  p.r
      [(give (respond (mime-type (rear u.fp)) [(met 3 p.r) p.r])) state]
    =/  m  (as-mime u.d rev u.fp)
    ?~  m  [(give not-found:gen:server) state]
    [(give (respond (mime-type (rear u.fp)) q.u.m)) state]
  ::
      [%write @ ~]
    ?.  post  [(give (status 405)) state]
    =/  d  (slaw %tas i.t.pax)
    ?.  &(?=(^ d) ?=(^ body.request.req))  nope
    =/  j  (de:json:html q.u.body.request.req)
    ?~  j  nope
    =/  p  (parse-edits u.j)
    ?~  p  nope
    (commit give u.d base.u.p edits.u.p)
  ::
      [%put @ ^]
    ?.  post  [(give (status 405)) state]
    =/  d  (slaw %tas i.t.pax)
    =/  fp  (file-path t.t.pax ext)
    ?.  &(?=(^ d) ?=(^ fp) ?=(^ rev))  nope
    =/  =octs  ?~(body.request.req [0 0] u.body.request.req)
    ?.  (lte p.octs 16.777.216)  [(give (status 413)) state]
    (commit give u.d u.rev [u.fp %mime octs]~)
  ::
      [%job @ ~]
    =/  j  (~(get by jobs) i.t.pax)
    ?~  j  [(give not-found:gen:server) state]
    :_  state
    %-  give  %-  jr
    %-  pairs:enjs:format
    :~  state+s+-.step.u.j
        err+?.(?=(%bad -.step.u.j) ~ s+why.step.u.j)
        rev+(numb:enjs:format ud:.^(cass:clay %cw (dp desk.u.j ~)))
    ==
  ::
      [%ship @ ~]
    ?.  post  [(give (status 405)) state]
    ?+    i.t.pax  nope
        %pack
      [[[%pass /pack %arvo %d %flog %pack ~] (give (status 204))] state]
        %meld
      [[[%pass /meld %arvo %d %flog %meld ~] (give (status 204))] state]
        %mass
      [[[%pass /mass %arvo %d %mass ~] (give (status 204))] state(busy &)]
    ==
  ::
      [%mass ~]
    :_  state
    %-  give
    %+  respond  'application/json'
    %-  as-octs:mimes:html
    %+  rap  3
    :~  '{"busy":'  ?:(busy 'true' 'false')
        ',"when":'  ?~(mass 'null' (en:json:html (sect:enjs:format when.u.mass)))
        ',"report":'  ?~(mass 'null' txt.u.mass)
        '}'
    ==
  ::
      [%s3 ~]
    ?.  post  [(give (status 405)) state]
    ?~  body.request.req  nope
    =/  j  (de:json:html q.u.body.request.req)
    ?~  j  nope
    =/  p
      %.  u.j
      (ot:dejs-soft:format ~[method+so:dejs-soft:format url+so:dejs-soft:format])
    ?~  p  nope
    =/  [method=@t url=@t]  u.p
    ?.  ?=(?(%'GET' %'DELETE') method)  nope
    ?.  (our-bucket url)  [(give (status 403)) state]
    :_  state
    :_  ~
    :*  %pass  /s3/[eyre-id]  %arvo  %i
        %request  [method (keep-escapes url) ~ ~]  *outbound-config:iris
    ==
  ::
      [%kiln @ @ ~]
    ?.  post  [(give (status 405)) state]
    =*  act  i.t.pax
    =/  dd  (slaw %tas i.t.t.pax)
    ?~  dd  nope
    =*  d  u.dd
    ::  never pull the floor out: %base runs the ship, and we run the page
    ::
    ?:  &(|(=(%base d) =(q.byk.bowl d)) !?=(?(%pause %resume) act))
      [(give (status 409)) state]
    =/  pk  pikes
    =/  p  (~(get by pk) d)
    ?~  p  [(give not-found:gen:server) state]
    =/  hood  |=([m=mark v=vase] `card`[%pass /kiln/[d] %agent [our.bowl %hood] %poke m v])
    ?+    act  nope
        %suspend    [[(hood %kiln-suspend !>(`desk`d)) (give (status 204))] state]
        %revive     [[(hood %kiln-revive !>(`desk`d)) (give (status 204))] state]
        %uninstall
      :-  [(hood %kiln-uninstall !>(`desk`d)) (give (status 204))]
      state(paused (~(del by paused) d))
    ::
        %pause
      ?~  sync.u.p  [(give (status 409)) state]
      :-  [(hood %kiln-pause !>(`desk`d)) (give (status 204))]
      state(paused (~(put by paused) d u.sync.u.p))
    ::
        %resume
      =/  src  (~(get by paused) d)
      ?~  src  [(give (status 409)) state]
      :-  [(hood %kiln-install !>([`desk`d ship.u.src desk.u.src])) (give (status 204))]
      state(paused (~(del by paused) d))
    ==
  ::
      [%install @ @ ~]
    ?.  post  [(give (status 405)) state]
    =/  who  (slaw %p i.t.pax)
    =/  dd  (slaw %tas i.t.t.pax)
    ?.  &(?=(^ who) ?=(^ dd))  nope
    =*  d  u.dd
    ::  a desk we uninstalled stays, suspended; kiln won't wake it for an
    ::  identical remote, so revive it too, as Landscape does
    ::
    =/  old  (~(get by pikes) d)
    =/  wake=(list card)
      ?.  &(?=(^ old) !?=(%live zest.u.old))  ~
      :~  [%pass /kiln/revive/[d] %agent [our.bowl %hood] %poke %kiln-revive !>(`desk`d)]
      ==
    :_  state(paused (~(del by paused) d))
    %+  weld
      ^-  (list card)
      :~  :*  %pass  /kiln/install/[d]  %agent  [our.bowl %hood]
              %poke  %kiln-install  !>([`desk`d u.who `desk`d])
      ==  ==
    (weld wake (give (status 204)))
  ::
      [%ally @ ~]
    ?.  post  [(give (status 405)) state]
    =/  who  (slaw %p i.t.pax)
    ?~  who  nope
    ?.  (running %treaty)  [(give (status 409)) state]
    :_  state
    :-  :*  %pass  /ally/(scot %p u.who)  %agent  [our.bowl %treaty]
            %poke  %ally-update-0  !>(`ally-diff`[%add u.who])
        ==
    (give (status 204))
  ::
      [%hi @ ~]
    ::  say hi, like |hi
    ?.  post  [(give (status 405)) state]
    =/  who  (slaw %p i.t.pax)
    ?~  who  nope
    :_  state
    :-  :*  %pass  /hi/(scot %p u.who)  %agent  [our.bowl %hood]
            %poke  %helm-send-hi  !>([u.who ~])
        ==
    (give (status 204))
  ::
      [%hark %seen ~]
    ?.  post  [(give (status 405)) state]
    ?.  (running %hark)  [(give (status 409)) state]
    :_  state
    :-  :*  %pass  /hark/seen  %agent  [our.bowl %hark]
            %poke  %hark-action  !>([%saw-seam `seam`[%all ~]])
        ==
    (give (status 204))
  ==
::
::  +file-path: the clay path for url segments, with the extension
::  the request line split off as the mark
::
++  file-path
  |=  [seg=(list @t) ext=(unit @ta)]
  ^-  (unit path)
  ?:  =(~ seg)  ~
  ?.  (levy seg |=(s=@t ((sane %ta) s)))  ~
  =/  p=path  ;;(path seg)
  ?~  ext  `p
  ?.  ((sane %ta) u.ext)  ~
  `(snoc p u.ext)
::
::  +parse-edits: {base: rev, files: [{path, text | from, src | del}]}
::
++  parse-edits
  |=  jon=json
  ^-  (unit [base=@ud edits=(list edit)])
  =/  r
    %-  mule  |.
    ?>  ?=([%o *] jon)
    =/  fs  (~(got by p.jon) 'files')
    ?>  ?=([%a ^] fs)
    :-  (ni:dejs:format (~(got by p.jon) 'base'))
    %+  turn  p.fs
    |=  f=json
    ^-  edit
    ?>  ?=([%o *] f)
    =/  pax=path  (stab (so:dejs:format (~(got by p.f) 'path')))
    ?>  ?=([@ @ *] pax)
    =/  text  (~(get by p.f) 'text')
    ?^  text  [pax %mime (as-octs:mimes:html (so:dejs:format u.text))]
    =/  from  (~(get by p.f) 'from')
    ?^  from
      ::  src: another file of the same mark, to move or copy one
      ::
      =/  src  (~(get by p.f) 'src')
      ?~  src  [pax %from (ni:dejs:format u.from)]
      =/  old=path  (stab (so:dejs:format u.src))
      ?>  =((rear old) (rear pax))
      [pax %copy (ni:dejs:format u.from) old]
    ?>  (~(has by p.f) 'del')
    [pax %del ~]
  ?:(?=(%| -.r) ~ `p.r)
::
::  +commit: check an edit, then schedule it
::
++  commit
  |=  [give=$-(simple-payload:http (list card)) d=desk base=@ud edits=(list edit)]
  ^-  (quip card state-5)
  =/  say
    |=  [code=@ud key=@t =json]
    =/  p  (jr (pairs:enjs:format [key json]~))
    (give p(status-code.response-header code))
  ?.  (~(has by pikes) d)  [(give not-found:gen:server) state]
  =/  top  ud:.^(cass:clay %cw (dp d ~))
  ?:  |((gth base top) =(0 base))  [(give (status 400)) state]
  ::  the kernel only changes by update
  ::
  ?:  &(=(%base d) (lien edits |=(e=edit ?=([%sys *] path.e))))
    [(say 403 'err' s+'%base/sys is the kernel: it only changes by update') state]
  ::  someone else changed one of these since the page read it
  ::
  =/  late
    %+  skip  edits
    |=(e=edit =((file-hash d base path.e) (file-hash d top path.e)))
  ?^  late
    [(say 409 'changed' a+(turn late |=(e=edit `json`s+(spat path.e)))) state]
  =/  r  (mule |.((turn edits (edit-miso d))))
  ?:  ?=(%| -.r)  [(say 422 'err' s+(tang-text p.r)) state]
  =/  id  (scot %uv (end [3 8] (sham eny.bowl d edits)))
  ::  forget finished commits after an hour
  ::
  =/  keep
    %-  ~(gas by *(map @ta job))
    %+  skim  ~(tap by jobs)
    |=([@ta j=job] (lth now.bowl (add when.j ~h1)))
  :_  state(jobs (~(put by keep) id [now.bowl d edits %wait ~]))
  :-  [%pass /commit/[id] %arvo %b %wait now.bowl]
  (say 202 'id' s+id)
::
++  file-hash
  |=  [d=desk rev=@ud p=path]
  ^-  (unit @uvI)
  fil:.^(arch %cy (weld (dp d `rev) p))
::  +has-mark: does a desk have this mark's file (/mar/docket/0 is %docket-0)
::
++  has-mark
  |=  [d=desk m=mark]
  ^-  ?
  %+  lien  (segments:clay m)
  |=(p=path .^(? %cu (zing ~[(dp d ~) /mar p /hoon])))
::  +as-mime: a file as bytes, by its own mark
::
++  as-mime
  |=  [d=desk rev=(unit @ud) p=path]
  ^-  (unit mime)
  =/  m  (rear p)
  =/  r
    %-  mule  |.
    ?:  =(%mime m)  .^(mime %cx (weld (dp d rev) p))
    ?>  (has-mark d m)
    =/  t  .^(tube:clay %cc (weld (dp d ~) /[m]/mime))
    !<(mime (t .^(vase %cr (weld (dp d rev) p))))
  ?:(?=(%| -.r) ~ `p.r)
::  +edit-miso: one file of a commit as clay wants it.  crashes if the
::  contents aren't valid for the file's mark
::
++  edit-miso
  |=  d=desk
  |=  e=edit
  ^-  [path miso:clay]
  =/  m  (rear path.e)
  =/  here=?  !=(~ fil:.^(arch %cy (weld (dp d ~) path.e)))
  :-  path.e
  ?:  ?=(%del -.how.e)
    ~|  "{(spud path.e)} is already gone"
    ?>  here
    [%del ~]
  =/  =cage
    :-  m
    ?:  ?=(%from -.how.e)
      [%noun .^(* %cx (weld (dp d `rev.how.e) path.e))]
    ?:  ?=(%copy -.how.e)
      [%noun .^(* %cx (weld (dp d `rev.how.e) src.how.e))]
    =/  =mime  [/application/x-urb-unknown p.how.e]
    ?:  =(%mime m)  !>(mime)
    ~|  "%{(trip d)} has no %{(trip m)} mark, so it can't hold .{(trip m)} files"
    ?>  (has-mark d m)
    ~|  "not a valid .{(trip m)} file"
    (.^(tube:clay %cc (weld (dp d ~) /mime/[m])) !>(mime))
  ?:(here [%mut cage] [%ins cage])
::
++  told-text
  |=  =told:dill
  ^-  @t
  ?-  -.told
    %text  (end [3 20.000] (crip p.told))
    %talk  (tang-text p.told)
    %crud  (tang-text [leaf+(trip p.told) (flop q.told)])
  ==
::
++  tang-text
  |=  t=tang
  ^-  @t
  %+  end  [3 20.000]
  %-  of-wain:format
  %+  turn  `wall`(zing (turn t |=(k=tank (wash [0 100] k))))
  |=(l=tape (crip l))
::
++  quacs-json
  |=  q=(list quac:dill)
  ^-  json
  :-  %a
  %+  turn  q
  |=  k=quac:dill
  ^-  json
  %-  pairs:enjs:format
  :~  name+s+name.k
      size+(numb:enjs:format size.k)
      kids+(quacs-json quacs.k)
  ==
::  +keep-escapes: the runtime decodes a url's %xx and sends them bare, which
::  breaks names with spaces and spoils the signature; escape the % itself
::
++  keep-escapes
  |=  url=@t
  ^-  @t
  (rap 3 (turn (rip 3 url) |=(c=@ ?:(=('%' c) '%25' c))))
::  +our-bucket: is this url on the s3 endpoint set in %storage?
::
++  our-bucket
  |=  url=@t
  ^-  ?
  ?.  (running %storage)  |
  =/  r
    %-  mule  |.
    =/  j  .^(json %gx (bp %storage /credentials/json))
    =/  end=@t
      %.  j
      =,  dejs:format
      (ot ['storage-update' (ot [%credentials (ou [%endpoint (un so)] ~)] ~)] ~)
    =?  end  !|(=('http://' (^end [3 7] end)) =('https://' (^end [3 8] end)))
      (cat 3 'https://' end)
    =(p:(need (de-purl:html url)) p:(need (de-purl:html end)))
  ?:(?=(%| -.r) | p.r)
::
++  mime-type
  |=  m=@ta
  ^-  @t
  ?+  m  'application/octet-stream'
    %png   'image/png'
    %jpg   'image/jpeg'
    %jpeg  'image/jpeg'
    %gif   'image/gif'
    %webp  'image/webp'
    %ico   'image/x-icon'
    %svg   'image/svg+xml'
    %woff  'font/woff'
    %woff2  'font/woff2'
  ==
::
++  pikes
  ^-  (map desk pike)
  .^((map desk pike) %gx (bp %hood /kiln/pikes/kiln-pikes))
::  +coming: the kernel %base has ready and is waiting to run, if any.  what
::  desks have queued says nothing by itself: it's kept after they're suspended
::
++  coming
  |=  ps=(map desk pike)
  ^-  (unit @ud)
  =/  b  (~(get by ps) %base)
  ?~  b  ~
  =/  ks=(list @ud)
    (murn ~(tap in wic.u.b) |=(w=weft ?.(&(=(%zuse lal.w) (lth num.w zuse)) ~ `num.w)))
  ?~  ks  ~
  `(roll t.ks |=([a=@ud b=_i.ks] (min a b)))
::  +stuck: is it running, with no version for that kernel?  that's what holds
::  the kernel back
::
++  stuck
  |=  [next=(unit @ud) d=desk p=pike]
  ^-  ?
  ?&  ?=(^ next)
      !=(%base d)
      ?=(%live zest.p)
      !(~(has in wic.p) [%zuse u.next])
  ==
::
++  charges
  ^-  (map desk charge:docket)
  ?.  (running %docket)  ~
  =/  u  .^(charge-update:docket %gx (bp %docket /charges/charge-update))
  ?.(?=(%initial -.u) ~ initial.u)
::
::  +bill: the agents a desk's desk.bill starts
::
++  bill
  |=  d=desk
  ^-  (list dude:gall)
  =/  p  (dp d ~)
  =/  r
    %-  mule  |.
    ?.  .^(? %cu (weld p /desk/bill))  *(list dude:gall)
    .^((list dude:gall) %cx (weld p /desk/bill))
  ?:(?=(%| -.r) ~ p.r)
::
++  ver
  |=  v=version:docket
  ^-  @t
  (crip "{(scow %ud major.v)}.{(scow %ud minor.v)}.{(scow %ud patch.v)}")
::
++  docket-json
  |=  [d=desk c=(unit charge:docket)]
  ^-  json
  =,  enjs:format
  ?~  c  ~
  =*  k  docket.u.c
  %-  pairs
  :~  title+s+title.k
      info+s+info.k
      color+s+(crip ((x-co:co 6) color.k))
      image+?~(image.k ~ s+u.image.k)
      version+s+(ver version.k)
      website+s+website.k
      license+s+license.k
      chad+s+-.chad.u.c
      :-  %href
      ?-  -.href.k
        %glob  s+(crip "/apps/{(trip base.href.k)}/")
        %site  s+(spat path.href.k)
      ==
      :-  %glob
      ?.  ?=(%glob -.href.k)  ~
      =*  g  glob-reference.href.k
      %-  pairs
      :~  hash+s+(scot %uv hash.g)
          :-  %location
          ?-  -.location.g
            %http  s+url.location.g
            %ames  s+(scot %p ship.location.g)
          ==
      ==
  ==
::
::  +desks-json: everything the launcher and taskbar need, per desk
::
++  desks-json
  ^-  json
  =,  enjs:format
  =/  ch    charges
  =/  ps    pikes
  =/  next  (coming ps)
  :-  %a
  %+  turn  ~(tap by ps)
  |=  [d=desk p=pike]
  =/  ag  (bill d)
  %-  pairs
  :~  desk+s+d
      zest+s+zest.p
      hash+s+(scot %uv hash.p)
      sync+?~(sync.p ~ (pairs ~[ship+s+(scot %p ship.u.sync.p) desk+s+desk.u.sync.p]))
      paused+b+(~(has by paused) d)
      blocked+b+(stuck next d p)
      docket+(docket-json d (~(get by ch) d))
      agents+a+(turn ag |=(a=dude:gall (pairs ~[name+s+a live+b+(running a)])))
  ==
::
::  +widgets-json: the /vantage/json of every running desk that has one
::  (see docs/WIDGETS.md); the page checks what's inside
::
++  widgets-json
  ^-  json
  :-  %o
  %-  ~(gas by *(map @t json))
  %+  murn  ~(tap by pikes)
  |=  [d=desk p=pike]
  ^-  (unit [@t json])
  ?.  ?=(%live zest.p)  ~
  =/  r
    %-  mule  |.
    =/  f=path  (weld (dp d ~) /vantage/json)
    ?.  .^(? %cu f)  *json
    .^(json %cx f)
  ?:  ?=(%| -.r)  ~
  ?~  p.r  ~
  `[`@t`d p.r]
::
::  +desk-json: one desk in full, for the inspector
::
++  desk-json
  |=  d=desk
  ^-  json
  =,  enjs:format
  =/  p  (~(get by pikes) d)
  ?~  p  (pairs ~[here+b+|])
  =/  pa  (dp d ~)
  =/  cas  .^(cass:clay %cw pa)
  =/  fs   .^((list fpath) %ct pa)
  =/  ag  (bill d)
  =/  kel=(list weft)
    =/  r
      %-  mule  |.
      ?.  .^(? %cu (weld pa /sys/kelvin))  *(list weft)
      ~(tap in (waft-to-wefts:clay .^(waft:clay %cx (weld pa /sys/kelvin))))
    ?:(?=(%| -.r) ~ p.r)
  ::  the urls its agents serve
  ::
  =/  binds
    =/  r  (mule |.(.^((list [binding:eyre duct action:eyre]) %e (bp %bindings ~))))
    ?:  ?=(%| -.r)  ~
    %+  murn  p.r
    |=  [b=binding:eyre * a=action:eyre]
    ?.  ?=(%app -.a)  ~
    ?~  (find ~[app.a] ag)  ~
    `(pairs ~[agent+s+app.a path+s+(spat path.b) site+?~(site.b ~ s+u.site.b)])
  =/  bytes=@ud
    %+  roll  fs
    |=  [f=fpath n=@ud]
    =/  r  (mule |.(.^(* %cx (weld pa f))))
    ?:  ?=(%| -.r)  n
    (add n ?@(p.r (met 3 p.r) (met 3 (jam p.r))))
  %-  pairs
  :~  here+b+&
      desk+s+d
      zest+s+zest.u.p
      hash+s+(scot %uv hash.u.p)
      sync+?~(sync.u.p ~ (pairs ~[ship+s+(scot %p ship.u.sync.u.p) desk+s+desk.u.sync.u.p]))
      :-  %paused
      =/  src  (~(get by paused) d)
      ?~(src ~ (pairs ~[ship+s+(scot %p ship.u.src) desk+s+desk.u.src]))
      rev+(numb ud.cas)
      updated+?:(=(*@da da.cas) ~ (sect da.cas))
      files+(numb (lent fs))
      bytes+(numb bytes)
      docket+(docket-json d (~(get by charges) d))
      bindings+a+binds
      :-  %kelvins
      :-  %a
      %+  turn  (sort kel |=([a=weft b=weft] (gth num.a num.b)))
      |=(w=weft s+(crip "{(trip lal.w)} {(scow %ud num.w)}"))
      :-  %blocked
      =/  next  (coming pikes)
      ?.  &(?=(^ next) (stuck next d u.p))  a+~
      a+~[s+(crip "zuse {(scow %ud u.next)}")]
      :-  %agents
      :-  %a
      %+  turn  ag
      |=(a=dude:gall (pairs ~[name+s+a live+b+(running a)]))
  ==
::
++  tree-json
  |=  [d=desk rev=(unit @ud)]
  ^-  json
  =,  enjs:format
  :-  %a
  %+  turn  .^((list fpath) %ct (dp d rev))
  |=(p=fpath s+(spat p))
::
::  +file-json: a file as text, when it is text
::
++  file-json
  |=  [d=desk rev=(unit @ud) p=fpath]
  ^-  json
  =,  enjs:format
  =/  n  .^(* %cx (weld (dp d rev) p))
  =/  m=@ta  (rear p)
  =/  binary=?
    ?=(?(%png %jpg %jpeg %gif %webp %ico %woff %woff2 %ttf %otf %glob %jam %mp3 %wav %pdf) m)
  ?:  binary
    (pairs ~[path+s+(spat p) binary+b+& bytes+(numb ?@(n (met 3 n) (met 3 (jam n))))])
  ?@  n
    =/  big  (gth (met 3 n) 1.048.576)
    %-  pairs
    :~  path+s+(spat p)
        binary+b+|
        bytes+(numb (met 3 n))
        text+s+?:(big (end 3^1.048.576 n) n)
        clipped+b+big
    ==
  ::  a structured file (desk.bill, desk.docket-0, ...): its text, or failing
  ::  that the noun
  ::
  =/  mim  (as-mime d rev p)
  ?:  &(?=(^ mim) (lte p.q.u.mim 1.048.576))
    %-  pairs
    :~  path+s+(spat p)
        binary+b+|
        bytes+(numb p.q.u.mim)
        text+s+q.q.u.mim
    ==
  =/  pretty=(list @tD)
    =/  t  (mule |.((noah !>(;;((list @tas) n)))))
    ?:  ?=(%& -.t)  p.t
    =/  k  (mule |.((noah !>(;;([@tas @ud] n)))))
    ?:  ?=(%& -.k)  p.k
    =/  c  (mule |.((noah !>(;;(docket:docket n)))))
    ?:  ?=(%& -.c)  p.c
    (noah [%noun n])
  (pairs ~[path+s+(spat p) binary+b+| noun+b+& text+s+(crip pretty)])
::
::  +history-json: the last 60 revisions, newest first
::
++  history-json
  |=  d=desk
  ^-  json
  =,  enjs:format
  =/  top  ud:.^(cass:clay %cw (dp d ~))
  =/  low  ?:((gth top 60) (sub top 59) 1)
  =|  out=(list json)
  |-
  ?:  (gth low top)  (pairs ~[desk+s+d rev+(numb top) revs+a+out])
  =/  r
    %-  mule  |.
    =/  pa  (dp d `low)
    =/  c  .^(cass:clay %cw pa)
    =/  h  .^(@uv %cz pa)
    (pairs ~[rev+(numb low) date+(sect da.c) hash+s+(scot %uv h)])
  $(low +(low), out ?:(?=(%| -.r) out [p.r out]))
::
::  +diff-json: files added, removed and changed by one revision
::
++  diff-json
  |=  [d=desk n=@ud]
  ^-  json
  =,  enjs:format
  =/  now-p  (dp d `n)
  =/  lobes
    |=  pa=fpath
    ^-  (map fpath @uv)
    %-  ~(gas by *(map fpath @uv))
    %+  murn  .^((list fpath) %ct pa)
    |=  f=fpath
    =/  a  .^(arch %cy (weld pa f))
    ?~  fil.a  ~
    `[f u.fil.a]
  =/  new  (lobes now-p)
  =/  old  ?:((lte n 1) *(map fpath @uv) (lobes (dp d `(dec n))))
  =/  fmt  |=(l=(list fpath) a+(turn (sort l aor) |=(p=fpath s+(spat p))))
  %-  pairs
  :~  rev+(numb n)
      date+(sect da:.^(cass:clay %cw now-p))
      added+(fmt (skip ~(tap in ~(key by new)) |=(f=fpath (~(has by old) f))))
      removed+(fmt (skip ~(tap in ~(key by old)) |=(f=fpath (~(has by new) f))))
      :-  %changed
      %-  fmt
      %+  murn  ~(tap by new)
      |=  [f=fpath l=@uv]
      =/  o  (~(get by old) f)
      ?~  o  ~
      ?:(=(u.o l) ~ `f)
  ==
::
::  +vitals-json: the ship at a glance
::
++  vitals-json
  ^-  json
  =,  enjs:format
  =/  pk    pikes
  =/  ps    ~(tap by pk)
  =/  next  (coming pk)
  =/  live=(list [desk pike])  (skim ps |=([d=desk p=pike] ?=(%live zest.p)))
  =/  dudes=(list dude:gall)  (zing (turn live |=([d=desk *] (bill d))))
  =/  peers=@ud
    =/  r  (mule |.(.^((map @p ?(%alien %known)) %ax (bp %$ /peers))))
    ?:(?=(%| -.r) 0 ~(wyt by p.r))
  =/  life=@ud
    =/  r  (mule |.(.^(@ud %j (bp %life /(scot %p our.bowl)))))
    ?:(?=(%| -.r) 0 p.r)
  =/  rift=@ud
    =/  r  (mule |.(.^(@ud %j (bp %rift /(scot %p our.bowl)))))
    ?:(?=(%| -.r) 0 p.r)
  =/  sponsor=@p
    =/  r  (mule |.(.^(@p %j (bp %sein /(scot %p our.bowl)))))
    ?:(?=(%| -.r) our.bowl p.r)
  =/  binds=@ud
    =/  r  (mule |.(.^((list [binding:eyre duct action:eyre]) %e (bp %bindings ~))))
    ?:(?=(%| -.r) 0 (lent p.r))
  =/  kel=(list weft)
    =/  r  (mule |.(~(tap in (waft-to-wefts:clay .^(waft:clay %cx (bp %base /sys/kelvin))))))
    ?:(?=(%| -.r) ~ p.r)
  =/  base-rev=@ud  ud:.^(cass:clay %cw (bp %base ~))
  %-  pairs
  :~  ship+s+(scot %p our.bowl)
      class+s+(clan:title our.bowl)
      sponsor+s+(scot %p sponsor)
      chain+a+(turn (saxo:title our.bowl now.bowl our.bowl) |=(k=@p s+(scot %p k)))
      life+(numb life)
      rift+(numb rift)
      now+(sect now.bowl)
      peers+(numb peers)
      bindings+(numb binds)
      :-  %kernel
      a+(turn kel |=(w=weft s+(crip "{(trip lal.w)} {(scow %ud num.w)}")))
      ['baseHash' s+(scot %uv hash:(~(gut by pk) %base *pike))]
      ['baseRev' (numb base-rev)]
      :-  'baseSync'
      =/  bs  sync:(~(gut by pk) %base *pike)
      ?~(bs ~ s+(crip "{(scow %p ship.u.bs)}/{(trip desk.u.bs)}"))
      desks+(numb (lent ps))
      ['desksLive' (numb (lent live))]
      ['desksBlocked' (numb (lent (skim ps |=([d=desk p=pike] (stuck next d p)))))]
      ['desksSyncing' (numb (lent (skim live |=([d=desk p=pike] ?=(^ sync.p)))))]
      agents+(numb (lent dudes))
      ['agentsLive' (numb (lent (skim dudes |=(a=dude:gall (running a)))))]
  ==
--
