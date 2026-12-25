// The drawer "حال‌وهوای تو". Each mood is a small continuous station of its own beside the antenna:
// nothing to download, no list of songs and nothing to skip.
(() => {
    // Both addresses of a mood come from its own AzuraCast station:
    //   stream  https://a7.asurahosting.com/hls/<short name>/live.m3u8
    //   now     https://a7.asurahosting.com/api/nowplaying/<short name>
    // A mood without a stream shows as "به‌زودی". Until the first one has a stream, the page stays without
    // the drawer and keeps the Telegram button in its place.
    const stations = {
        raqs: {stream: "", now: ""},
        shad: {stream: "", now: ""},
        eshgh: {stream: "", now: ""},
        yad: {stream: "", now: ""},
        shab: {stream: "", now: ""},
    };
    if (!Object.values(stations).some(station => station.stream)) return;

    const id = name => document.getElementById(name);
    const player = window.javdanPlayer;
    let mood = null, track = {}, poll;

    const moods = [
        ["raqs", "دست‌افشان", "M12 13.5c-4 0-5.5-3-5.5-7.5 1.6 0 2.8.6 3.5 1.6.3-1.8 1-3.2 2-4.1 1 .9 1.7 2.3 2 4.1.7-1 1.9-1.6 3.5-1.6 0 4.5-1.5 7.5-5.5 7.5zM12 13.5v8M12 19c-2.6 0-4-1.2-4.6-3.2 2.4-.2 4 .9 4.6 3.2z"],
        ["shad", "شادمانه", "M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 1 0 0-9zM12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M19.1 4.9l-1.7 1.7M6.6 17.4l-1.7 1.7"],
        ["eshgh", "دلدادگی", "M12 20s-7.5-4.6-9-9.2C1.9 7.4 4 4.6 7.1 4.6c2 0 3.6 1.1 4.9 2.8 1.3-1.7 2.9-2.8 4.9-2.8 3.1 0 5.2 2.8 4.1 6.2-1.5 4.6-9 9.2-9 9.2zM7 8c-1.2.2-1.8 1-1.8 2.2"],
        ["yad", "یاد یاران", "M5 19c-1.5-7.5 3-14 14.5-14.5.3 10.5-5 16.3-12.6 14.4M3.5 21.5c2.5-5 5.5-8.6 10.5-11.5M9.2 14.2v-3.7M9.2 14.2h4"],
        ["shab", "خلوت شب", "M19.5 14.5a8 8 0 1 1-9.6-10.6 6.4 6.4 0 0 0 9.6 10.6zM17 4.2v3.6M15.2 6h3.6"],
    ];
    const icon = path => `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
        `stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;

    /** Gives new parts the look of existing ones, for every theme, width and state that the page knows. */
    function copyStyles(pairs) {
        const own = pairs.map(([, to]) => to).join();
        const only = `:is(${own}, :is(${own}) *)`;
        const copy = list => [...list].map(rule => {
            if (rule.selectorText) {
                const selector = pairs.reduce((text, [from, to]) =>
                    text.replace(new RegExp(`${from}(?![\\w-])`, "g"), to), rule.selectorText);
                return selector === rule.selectorText ? "" : `:is(${selector})${only}{${rule.style.cssText}}`;
            }
            const inside = rule.cssRules ? copy(rule.cssRules) : "";
            return inside && rule.cssText.startsWith("@") ? `${rule.cssText.slice(0, rule.cssText.indexOf("{"))}{${inside}}` : "";
        }).join("");
        return copy([...document.styleSheets].flatMap(sheet => [...sheet.cssRules]));
    }

    // ---- The key that opens it, and the drawer ----

    const note = icon("M9 18V6l10-2.5v11.5M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M19 15a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0");
    /** Phones get a wide key below the player's own keys, wide screens a small one beside them. */
    function makeKey(name, content) {
        const key = document.createElement("button");
        key.type = "button";
        key.id = name;
        key.title = "حال‌وهوای تو";
        key.setAttribute("aria-label", key.title);
        key.setAttribute("aria-haspopup", "dialog");
        key.innerHTML = content;
        key.onclick = () => {
            drawer.showModal();
            drawer.scrollTop = 0;
        };
        return key;
    }
    const drawer = document.createElement("dialog");
    drawer.id = "moodSheet";
    drawer.setAttribute("aria-labelledby", "moodHeading");
    drawer.innerHTML = `<div class="sheetHead"><h2 id="moodHeading">حال‌وهوای تو</h2>
        <button type="button" id="moodClose" aria-label="بستن">${icon("M6 6l12 12M6 18 18 6")}</button></div>
        <div id="moodWindow" aria-live="polite"><small id="moodState"></small><b id="moodSong" dir="auto"></b><span id="moodBy" dir="auto"></span></div>
        <div id="moodKeys">${moods.map(([name, title, path]) =>
            `<button type="button" data-mood="${name}" aria-pressed="false">${icon(path)}<b>${title}</b><small></small></button>`).join("")}</div>
        <button type="button" id="moodStop"></button>
        <button type="button" id="moodLive">بازگشت به رادیوی زنده</button>`;

    // What the mood plays, in the page's own display, in place of what is on air.
    const line = document.createElement("div");
    line.id = "moodLine";
    line.innerHTML = '<h1 id="moodTitle"></h1><div id="moodArtist"></div>';
    id("song").after(line);
    const picture = Object.assign(new Image(), {id: "moodArt", className: "stationArt", src: "icon-512.png", alt: ""});
    id("art").after(picture);
    const label = document.createElement("small");
    label.id = "moodName";
    id("stationSource").after(label);

    const style = document.createElement("style");
    style.textContent = copyStyles([
        ["#listenerContact", "#moodOpen"], ["#like", "#moodWide"], ["#studioSheet", "#moodSheet"], ["#studioClose", "#moodClose"],
        ["#outputs", "#moodKeys"], ["#relay", ":is(#moodStop, #moodLive)"], ["#song", "#moodLine"],
        ["#art", "#moodArt"], ["#np", "#moodTitle"], ["#ar", "#moodArtist"], ["#stationSource", "#moodName"],
    ]) + `
        #radio:has(#moodSheet[open]) { overflow: hidden; }
        #moodSheet[open] { animation: moodUp .34s cubic-bezier(.2, .8, .2, 1); }
        #moodSheet[open]::backdrop { animation: moodDim .34s; }
        @keyframes moodUp { from { transform: translateY(100%); } }
        @keyframes moodDim { from { opacity: 0; } }
        @media (prefers-reduced-motion: reduce) { #moodSheet[open], #moodSheet[open]::backdrop { animation: none; } }
        #radio #moodSheet > * + * { margin-top: 12px; }
        #moodWindow { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
            min-height: 104px; padding: 12px 16px; text-align: center; border: 3px solid transparent; border-radius: 14px;
            line-height: 1.5; color: #241a10; box-shadow: inset 0 0 18px #6b4a1c66;
            background: linear-gradient(#fffdf3, #fbeecb 60%, #e6cb92) padding-box, var(--gilt) border-box; }
        [data-theme=dark] #moodWindow { color: #ffe4a6; box-shadow: inset 0 0 22px #000;
            background: radial-gradient(ellipse 90% 110% at 50% 115%, #6a3d12, #1c1108 62%, #070504) padding-box, var(--gilt) border-box; }
        #moodWindow small { font-size: 13px; opacity: .8; }
        #moodWindow b { font-size: 20px; overflow-wrap: anywhere; }
        #moodWindow span { font-size: 15px; opacity: .85; }
        #moodWindow :empty { display: none; }
        #radio #moodSheet #moodKeys { grid-template-columns: 1fr 1fr; gap: 10px; }
        #radio #moodSheet #moodKeys button { display: grid; grid-template-columns: 30px 1fr; column-gap: 12px;
            align-content: center; justify-items: start; min-height: 74px; padding: 8px 14px; text-align: start; }
        #radio #moodSheet #moodKeys button:last-child { grid-column: 1 / -1; justify-self: center; width: calc(50% - 5px); }
        #radio #moodSheet #moodKeys svg { grid-row: 1 / 3; align-self: center; width: 30px; height: 30px; }
        #radio #moodSheet #moodKeys b { font-size: 16.5px; line-height: 1.5; align-self: end; }
        #radio #moodSheet #moodKeys b:has(+ :empty) { grid-row: 1 / 3; align-self: center; }
        #moodKeys small { font-size: 12.5px; line-height: 1.4; opacity: .75; }
        :root[data-theme] #radio #moodKeys button[aria-pressed=true] { color: #fff3cd !important;
            background: radial-gradient(ellipse 90% 90% at 50% 112%, #b9771e, #3a210a 58%, #0b0704) padding-box, var(--gilt) border-box !important; }
        :root[data-theme] #radio #moodKeys button:disabled { opacity: .5; }
        #radio #moodSheet :is(#moodStop, #moodLive) { height: 56px; margin-top: 12px !important; }
        :root[data-theme] #radio #moodStop { color: var(--lettering) !important;
            background: var(--lacquer) padding-box, var(--gilt) border-box !important; }
        #radio #moodSheet :is(#moodStop, #moodLive) { display: none; }
        #radio #moodSheet.playing :is(#moodStop, #moodLive) { display: flex; }
        @media (min-width: 600px) and (orientation: landscape) { #radio #moodOpen { display: none; } }
        @media not all and (min-width: 600px) and (orientation: landscape) { #radio #moodWide { display: none; } }
        /* On a computer the two small keys stand above each other, so the green one keeps its width. */
        @media (min-width: 900px) and (min-height: 571px) and (orientation: landscape) and (hover: hover) and (pointer: fine) {
            :root[data-theme] #radio:not([data-zoom]) #now #keys { display: grid; grid-template: 1fr 1fr / minmax(0, 1fr) calc(.72 * var(--header)); }
            :root[data-theme] #radio:not([data-zoom]) #now #keys :is(#pp, #like, #moodWide) { height: auto; min-height: 0; align-self: stretch; }
            :root[data-theme] #radio:not([data-zoom]) #now #keys #pp { grid-area: 1 / 1 / 3 / 2; }
            :root[data-theme] #radio:not([data-zoom]) #now #keys :is(#like, #moodWide) { grid-column: 2; width: 100%; aspect-ratio: auto; }
            :root[data-theme] #radio:not([data-zoom]) #now #keys :is(#like, #moodWide) svg { width: calc(.24 * var(--header)); height: calc(.24 * var(--header)); }
            :root[data-theme] #radio.moodOn:not([data-zoom]) #now #keys #pp { font-size: calc(.8 * var(--mid)); }
            :root[data-theme] #radio:is(.moodOn, :has(#like[hidden])):not([data-zoom]) #now #keys #moodWide { grid-row: 1 / 3; }
        }
        #radio:not(.moodOn) :is(#moodLine, #moodName, #moodArt) { display: none !important; }
        #radio.moodOn :is(#song, #soon, #notice, #like, #musicOpen, #stationSource, #voice, #art, #zoomname) { display: none !important; }`;
    document.head.append(style);
    id("listenerContact").replaceWith(makeKey("moodOpen", `${note}<span>حال‌وهوای تو</span>`));
    id("keys").append(makeKey("moodWide", note));
    id("radio").append(drawer); // The page's other sheets stand in a part that wide screens hide.
    for (const key of id("moodKeys").children) {
        key.disabled = !stations[key.dataset.mood].stream;
        key.lastElementChild.textContent = key.disabled ? "به‌زودی" : "";
    }

    // ---- What the keys do ----

    function choose(name) {
        mood = name;
        track = {};
        player.tune({...stations[name], track: description()});
        follow();
    }
    function goLive() {
        drawer.close();
        player.tune(null);
    }
    const toggle = () => player.wanted ? player.stop() : player.start();
    id("moodClose").onclick = () => drawer.close();
    id("moodLive").onclick = goLive;
    id("moodStop").onclick = toggle;
    drawer.onclick = event => {
        const chosen = event.target.closest("[data-mood]")?.dataset.mood;
        if (chosen) chosen === mood ? toggle() : choose(chosen);
        else if (event.target === drawer && event.clientY < drawer.getBoundingClientRect().top) drawer.close();
    };

    // ---- What a mood plays ----

    const nameOf = key => moods.find(([name]) => name === key)?.[1] || "";
    const description = () => ({title: track.title || nameOf(mood), artist: track.artist || "رادیو جاودان", album: nameOf(mood)});

    /**
     * A long mix can carry its songs in the custom field `tracklist`, as programmes on the antenna do:
     * [{"start": 0, "end": 245, "title": "…", "artist": "…"}, …] in seconds. Otherwise the mix has one title.
     */
    function songOf({song, ...entry}) {
        const whole = {title: song.title || song.text || "", artist: song.artist || ""};
        try {
            const list = song.custom_fields?.tracklist, position = player.position(entry);
            const part = (typeof list === "string" ? JSON.parse(list) : list)
                ?.find(({start, end}) => start <= position && position < end);
            return part?.title ? {title: String(part.title), artist: String(part.artist || whole.artist)} : whole;
        } catch { return whole; }
    }

    /** Asks the mood's station every ten seconds for its song, as long as the mood is chosen. */
    async function follow() {
        clearTimeout(poll);
        const asked = mood, address = stations[mood]?.now;
        if (!address) return;
        if (player.wanted) try {
            const response = await fetch(`${address}?t=${Date.now()}`,
                {cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(8000)});
            const entry = response.ok && (await response.json()).now_playing;
            if (asked !== mood) return;
            if (entry?.song) {
                track = songOf(entry);
                player.describe(description());
                show();
            }
        } catch { /* The last title stays until the station answers again. */ }
        if (asked !== mood) return;
        clearTimeout(poll);
        poll = setTimeout(follow, 10000);
    }

    // ---- What the page shows ----

    function put(name, text) {
        if (id(name).textContent !== text) id(name).textContent = text;
    }
    function show() {
        const {title = "", artist = ""} = track, name = nameOf(mood);
        id("radio").classList.toggle("moodOn", !!mood);
        drawer.classList.toggle("playing", !!mood);
        for (const key of id("moodKeys").children) key.setAttribute("aria-pressed", key.dataset.mood === mood);
        put("moodState", mood ? `${name} · ${id("st").textContent}` : "کانال‌های کوچک رادیو، جدا از پخش زنده");
        put("moodSong", mood ? title || name : "یک حال‌وهوا را انتخاب کن");
        put("moodBy", artist);
        put("moodTitle", title || name);
        id("moodTitle").className = title.length > 22 ? "long" : "";
        put("moodArtist", artist);
        put("moodName", name);
        put("moodStop", player.wanted ? "توقف" : "ادامه");
    }
    // The page's own status line changes with every step of the player.
    document.addEventListener("javdan:player", event => {
        if (!event.detail) {
            mood = null;
            clearTimeout(poll);
        }
        show();
    });
    show();
})();
