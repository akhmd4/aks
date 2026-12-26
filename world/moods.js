// The drawer "حال‌وهوای تو". Each mood is a small continuous station of its own beside the antenna:
// nothing to download and no list of songs. Its cassette deck works like a radio's: pause stops the sound, play joins
// the running tape again, and the two winding keys change to the cassette before or after.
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
    let mood = null, track = {}, entry = null, poll;

    const moods = [
        ["raqs", "دست‌افشان", "M12 13.5c-4 0-5.5-3-5.5-7.5 1.6 0 2.8.6 3.5 1.6.3-1.8 1-3.2 2-4.1 1 .9 1.7 2.3 2 4.1.7-1 1.9-1.6 3.5-1.6 0 4.5-1.5 7.5-5.5 7.5zM12 13.5v8M12 19c-2.6 0-4-1.2-4.6-3.2 2.4-.2 4 .9 4.6 3.2z"],
        ["shad", "شادمانه", "M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 1 0 0-9zM12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M19.1 4.9l-1.7 1.7M6.6 17.4l-1.7 1.7"],
        ["eshgh", "دلدادگی", "M12 20s-7.5-4.6-9-9.2C1.9 7.4 4 4.6 7.1 4.6c2 0 3.6 1.1 4.9 2.8 1.3-1.7 2.9-2.8 4.9-2.8 3.1 0 5.2 2.8 4.1 6.2-1.5 4.6-9 9.2-9 9.2zM7 8c-1.2.2-1.8 1-1.8 2.2"],
        ["yad", "یاد یاران", "M5 19c-1.5-7.5 3-14 14.5-14.5.3 10.5-5 16.3-12.6 14.4M3.5 21.5c2.5-5 5.5-8.6 10.5-11.5M9.2 14.2v-3.7M9.2 14.2h4"],
        ["shab", "خلوت شب", "M19.5 14.5a8 8 0 1 1-9.6-10.6 6.4 6.4 0 0 0 9.6 10.6zM17 4.2v3.6M15.2 6h3.6"],
    ];
    const icon = path => `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
        `stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;

    const solid = path => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" ` +
        `stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><path d="${path}"/></svg>`;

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
        <div id="moodDeck"><canvas id="moodTape" aria-hidden="true"></canvas>
            <div id="moodWindow" aria-live="polite"><small id="moodState"></small><b id="moodSong" dir="auto"></b><span id="moodBy" dir="auto"></span></div>
            <div id="moodTransport" dir="ltr">
                <button type="button" id="tapeBack">${solid("M11.5 5v14L2 12zM21.5 5v14L12 12z")}<small></small></button>
                <button type="button" id="tapePlay" aria-label="پخش">${solid("M6.5 4v16L20 12z")}</button>
                <button type="button" id="tapePause" aria-label="مکث">${solid("M6 4.5h4v15H6zM14 4.5h4v15h-4z")}</button>
                <button type="button" id="tapeNext">${solid("M2.5 5v14l9.5-7zM12 5v14l9.5-7z")}<small></small></button>
            </div></div>
        <div id="moodKeys">${moods.map(([name, title, path]) =>
            `<button type="button" data-mood="${name}" aria-pressed="false">${icon(path)}<b>${title}</b><small></small></button>`).join("")}</div>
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
    // Noto Naskh Arabic Bold, Persian letters only (SIL Open Font License 1.1), for the lettering of the cassette
    style.textContent = `@font-face { font-family: JavdanNaskh; src: url(naskh.woff2) format("woff2"); font-weight: 700; }` + copyStyles([
        ["#listenerContact", "#moodOpen"], ["#like", "#moodWide"], ["#studioSheet", "#moodSheet"], ["#studioClose", "#moodClose"],
        ["#outputs", "#moodKeys"], ["#relay", "#moodLive"], ["#song", "#moodLine"],
        ["#art", "#moodArt"], ["#np", "#moodTitle"], ["#ar", "#moodArtist"], ["#stationSource", "#moodName"],
    ]) + `
        #radio:has(#moodSheet[open]) { overflow: hidden; }
        #moodSheet[open] { animation: moodUp .34s cubic-bezier(.2, .8, .2, 1); }
        #moodSheet[open]::backdrop { animation: moodDim .34s; }
        @keyframes moodUp { from { transform: translateY(100%); } }
        @keyframes moodDim { from { opacity: 0; } }
        @media (prefers-reduced-motion: reduce) { #moodSheet[open], #moodSheet[open]::backdrop { animation: none; } }
        #radio #moodSheet > * + * { margin-top: 12px; }
        #moodWindow { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
        #moodDeck { position: relative; display: grid; gap: 10px; justify-items: center; }
        /* The cassette keeps its true proportions and gives way first where the screen is low. */
        #moodTape { display: block; width: min(100%, 48dvh, 400px); aspect-ratio: 416 / 272; }
        #moodTransport { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; width: 100%; }
        :root[data-theme] #radio #moodTransport button { display: grid; place-content: center; justify-items: center; gap: 1px; min-width: 0;
            height: 58px; color: var(--lettering, #f3dca6) !important; border: 2px solid transparent; border-radius: 12px;
            background: linear-gradient(176deg, #3a3b3c, #191a1a 14%, #080808 52%, #000 74%, #141414) padding-box, var(--gilt) border-box !important;
            box-shadow: 0 3px 5px #0007, inset 0 1px #ffffff2e; transition: transform .09s, box-shadow .09s; }
        :root[data-theme] #radio #moodTransport button:is(:active, [aria-pressed=true]) { transform: translateY(2px);
            box-shadow: 0 1px 1px #0007, inset 0 2px 7px #000; }
        :root[data-theme] #radio #moodTransport button[aria-pressed=true] { color: #fff3cd !important;
            background: radial-gradient(ellipse 90% 90% at 50% 112%, #b9771e, #3a210a 58%, #0b0704) padding-box, var(--gilt) border-box !important; }
        :root[data-theme] #radio #moodTransport button:disabled { opacity: .5; }
        #radio #moodSheet #moodTransport svg { width: 24px; height: 24px; color: inherit; }
        #moodTransport small { max-width: 100%; font-size: 12px; line-height: 1.35; opacity: .8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        #moodTransport small:empty { display: none; }
        #radio #moodSheet #moodKeys { grid-template-columns: 1fr 1fr; gap: 10px; }
        #radio #moodSheet #moodKeys button { display: grid; grid-template-columns: 30px 1fr; column-gap: 12px;
            align-content: center; justify-items: start; min-height: 58px; padding: 5px 14px; text-align: start; }
        #radio #moodSheet #moodKeys button:last-child { grid-column: 1 / -1; justify-self: center; width: calc(50% - 5px); }
        #radio #moodSheet #moodKeys svg { grid-row: 1 / 3; align-self: center; width: 30px; height: 30px; }
        #radio #moodSheet #moodKeys b { font-size: 16.5px; line-height: 1.5; align-self: end; }
        #radio #moodSheet #moodKeys b:has(+ :empty) { grid-row: 1 / 3; align-self: center; }
        #moodKeys small { font-size: 12.5px; line-height: 1.4; opacity: .75; }
        :root[data-theme] #radio #moodKeys button[aria-pressed=true] { color: #fff3cd !important;
            background: radial-gradient(ellipse 90% 90% at 50% 112%, #b9771e, #3a210a 58%, #0b0704) padding-box, var(--gilt) border-box !important; }
        :root[data-theme] #radio #moodKeys button:disabled { opacity: .5; }
        #radio #moodSheet #moodLive { display: none; height: 54px; margin-top: 12px !important; }
        #radio #moodSheet.playing #moodLive { display: flex; }
        /* Low screens: the five moods stand in one row, and nothing has to be scrolled. */
        @media (max-height: 740px) {
            #radio #moodSheet > * + * { margin-top: 10px; }
            #radio #moodSheet #moodKeys { grid-template-columns: repeat(5, 1fr); gap: 6px; }
            #radio #moodSheet #moodKeys button { display: flex; flex-direction: column; justify-content: center; align-items: center;
                gap: 1px; min-width: 0; min-height: 62px; padding: 4px 0; }
            #radio #moodSheet #moodKeys button:last-child { grid-column: auto; width: auto; justify-self: stretch; }
            #radio #moodSheet #moodKeys svg { width: 22px; height: 22px; }
            #radio #moodSheet #moodKeys b { align-self: center; font-size: 11.5px; white-space: nowrap; }
            #radio #moodSheet #moodKeys small { display: none; }
            #radio #moodSheet #moodLive { height: 48px; margin-top: 10px !important; }
        }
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

    const ready = moods.map(([name]) => name).filter(name => stations[name].stream);
    /** The mood whose cassette comes after (1) or before (-1) the one in the deck. */
    const beside = step => ready[(ready.indexOf(mood) + step + ready.length) % ready.length];

    function choose(name, wind = 0) {
        const step = wind || (mood && ready.indexOf(name) < ready.indexOf(mood) ? -1 : 1);
        tape.change(step, !!wind && !!mood);
        mood = name;
        track = {};
        entry = null;
        player.tune({...stations[name], track: description()});
        follow();
    }
    function goLive() {
        drawer.close();
        player.tune(null);
    }
    const play = () => mood ? player.wanted || player.start() : choose(ready[0]);
    const pause = () => mood && player.wanted && player.stop();
    id("moodClose").onclick = () => drawer.close();
    id("moodLive").onclick = goLive;
    id("tapePlay").onclick = play;
    id("tapePause").onclick = pause;
    const wind = step => mood && ready.length > 1 && choose(beside(step), step);
    id("tapeBack").onclick = () => wind(-1);
    id("tapeNext").onclick = () => wind(1);
    drawer.onclick = event => {
        const chosen = event.target.closest("[data-mood]")?.dataset.mood;
        if (chosen) chosen !== mood ? choose(chosen) : player.wanted ? pause() : play();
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
            const parts = typeof list === "string" ? JSON.parse(list) : list;
            const part = parts?.find(({start, end}) => start <= position && position < end);
            return part?.title ? {title: String(part.title), artist: String(part.artist || whole.artist), number: parts.indexOf(part) + 1} : whole;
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
            const answer = response.ok && (await response.json()).now_playing;
            if (asked !== mood) return;
            if (answer?.song) {
                entry = answer;
                refresh();
            }
        } catch { /* The last title stays until the station answers again. */ }
        if (asked !== mood) return;
        clearTimeout(poll);
        poll = setTimeout(follow, 10000);
    }

    /** Which song the tape has reached; also between two answers of the station. */
    function refresh() {
        if (!entry || !player.wanted) return;
        const next = songOf(entry);
        if (next.title === track.title && next.artist === track.artist) return;
        track = next;
        player.describe(description());
        show();
    }

    // ---- The cassette, drawn on canvas ----

    const tape = (() => {
        // Units: a cassette is 100.4 × 63.8 mm and its hubs stand 42.5 mm apart; four units are one millimetre.
        const W = 416, H = 272, left = 8, top = 9, width = 400, height = 254, hubY = 118;
        // The shape follows an Iranian music cassette of the 1970s: window with round ends, small scale window between the hubs.
        const supply = W / 2 - 85, takeUp = W / 2 + 85, hub = 26, full = 86;
        const windows = {x: supply - 34, y: hubY - 34, w: 238, h: 68, r: 34}, scaleWindow = {x: W / 2 - 46, y: hubY - 25, w: 92, h: 50};
        const speed = 190; // 4.76 cm of tape per second
        const canvas = id("moodTape"), context = canvas.getContext("2d");
        const calm = matchMedia("(prefers-reduced-motion: reduce)");
        const a = id("a");
        let scale = 0, text = {}, shown = null, old = null, change = null, frame = 0, last = 0;
        let velocity = 0, angles = [0, 0], part = 0, seconds = NaN, length = 0;

        const layer = () => Object.assign(document.createElement("canvas"), {width: canvas.width, height: canvas.height});
        const dark = () => document.documentElement.dataset.theme === "dark";
        function box(c, x, y, w, h, r) {
            c.beginPath();
            c.moveTo(x + r, y);
            for (const [ax, ay, bx, by] of [[x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y], [x, y, x + w, y]]) c.arcTo(ax, ay, bx, by, r);
            c.closePath();
        }
        function shade(c, x0, y0, x1, y1, stops) {
            const gradient = c.createLinearGradient(x0, y0, x1, y1);
            stops.forEach(([at, color]) => gradient.addColorStop(at, color));
            return gradient;
        }
        const gold = (c, x, y, w, h) => shade(c, x, y, x + w, y + h, [[0, "#6b4a1c"], [.2, "#f8e3a8"], [.38, "#a97c35"],
            [.54, "#fff3cd"], [.7, "#8d6427"], [.85, "#e4c37c"], [1, "#6b4a1c"]]);

        /** Writes one line that never leaves its place: first smaller, then shortened. */
        function line(c, words, x, y, room, size, {weight = 700, align = "center", least = .72, family = "VZ, Vazirmatn, Tahoma, sans-serif"} = {}) {
            if (!words) return;
            c.direction = /[\u0591-\u08ff]/.test(words) ? "rtl" : "ltr";
            c.textAlign = align;
            c.textBaseline = "middle";
            const font = size => c.font = `${weight} ${size}px ${family}`;
            font(size);
            const fit = Math.max(least, Math.min(1, room / c.measureText(words).width));
            font(size * fit);
            let rest = words;
            while (rest && c.measureText(rest).width > room + .5) rest = rest.replace(/…?$/, "").slice(0, -1).trimEnd() + "…";
            c.fillText(rest, x, y);
        }

        function screw(c, x, y, r, turn) {
            c.beginPath();
            c.arc(x, y, r, 0, 7);
            c.fillStyle = shade(c, x - r, y - r, x + r, y + r, [[0, "#fff0c0"], [.5, "#b98d45"], [1, "#5f421a"]]);
            c.fill();
            c.beginPath();
            for (const angle of [turn, turn + Math.PI / 2]) {
                const dx = .62 * r * Math.cos(angle), dy = .62 * r * Math.sin(angle);
                c.moveTo(x - dx, y - dy); c.lineTo(x + dx, y + dy);
            }
            c.strokeStyle = "#3a2911"; c.lineWidth = r * .27; c.stroke();
        }

        /** Below the label: rollers, the tape on its way past the heads, and the thicker part with its holes. */
        function foot(c) {
            const y = 206, end = top + height - 3;
            for (const x of [47, W - 47]) {
                c.beginPath(); c.arc(x, 233, 17, 0, 7);
                c.fillStyle = shade(c, x - 17, 216, x + 17, 250, [[0, "#f8e3a8"], [.45, "#b18f4e"], [1, "#6b4a1c"]]); c.fill();
                c.lineWidth = 1; c.strokeStyle = "#3a2911"; c.stroke();
                c.beginPath(); c.arc(x, 233, 12.5, 0, 7); c.strokeStyle = "#5f421a88"; c.stroke();
                c.beginPath(); c.arc(x, 233, 3.4, 0, 7); c.fillStyle = "#0a0806"; c.fill();
            }
            c.beginPath();
            c.moveTo(82, end); c.lineTo(88, y); c.lineTo(W - 88, y); c.lineTo(W - 82, end);
            c.closePath();
            c.fillStyle = shade(c, 0, y, 0, end, [[0, "#3b3c3d"], [.1, "#1b1b1b"], [1, "#060606"]]);
            c.fill();
            c.lineWidth = 1.2; c.strokeStyle = "#b18f4eaa"; c.stroke();
            c.beginPath(); c.moveTo(92, 229.5); c.lineTo(W - 92, 229.5); c.strokeStyle = "#ffffff14"; c.stroke();
            for (const x of [122, W - 122]) { c.beginPath(); c.arc(x, 245, 8, 0, 7); hole(); }
            for (const x of [166, W - 166]) { box(c, x - 5.5, 238, 11, 13, 2.5); hole(); }
            screw(c, W / 2, 245, 4, .8);
            function hole() {
                c.fillStyle = "#000"; c.fill();
                c.lineWidth = 1.4; c.strokeStyle = "#a97c35"; c.stroke();
            }
        }

        /** The label of the old tape in gold: lettering, emblem and colours keep their places. */
        function label(c, night) {
            const x = 23, y = 18, w = W - 46, h = 182, cut = 18;
            c.beginPath();
            c.moveTo(x + cut, y); c.lineTo(x + w - cut, y); c.lineTo(x + w, y + cut);
            c.arcTo(x + w, y + h, x, y + h, 4); c.arcTo(x, y + h, x, y, 4); c.lineTo(x, y + cut);
            c.closePath();
            c.fillStyle = night
                ? shade(c, x, y, x + w, y + h, [[0, "#c9a04e"], [.22, "#ecd08a"], [.45, "#cda554"], [.66, "#e6c77c"], [1, "#cda554"]])
                : shade(c, x, y, x + w, y + h, [[0, "#e6c67a"], [.22, "#fff0c2"], [.45, "#e9cc84"], [.66, "#fae3a6"], [1, "#dcb868"]]);
            c.fill();
            c.save();
            c.clip();
            c.lineWidth = .5;
            for (let row = y + 1; row < y + h; row += 1.5) { // brushed metal
                c.strokeStyle = row % 4 < 2 ? "#ffffff1f" : "#6b4a1c16";
                c.beginPath(); c.moveTo(x, row); c.lineTo(x + w, row); c.stroke();
            }
            c.restore();
            c.lineWidth = 1; c.strokeStyle = "#5f421acc"; c.stroke();

            const green = "#0b4a28", red = night ? "#7a1005" : "#961a08", black = "#17120b", violet = "#43246f";
            const naskh = {family: "JavdanNaskh, 'Noto Naskh Arabic', 'Geeza Pro', serif"}, {name, title, artist, state, lamp, side, number} = text;
            logo(c, green);
            emblem(c, 181, 47, night ? "#a82a0c" : "#c23c14", night ? "#e6c77c" : "#fbe6ae");

            // In place of the circled P: what the tape is doing
            c.strokeStyle = c.fillStyle = black;
            c.lineWidth = 1.5;
            c.beginPath(); c.arc(212, 56, 8.6, 0, 7); c.stroke();
            c.fillStyle = lamp === "on" ? green : lamp ? red : black;
            c.beginPath();
            if (lamp === "on") { c.moveTo(209.4, 51.6); c.lineTo(217, 56); c.lineTo(209.4, 60.4); }
            else if (lamp) for (const dot of [207.6, 212, 216.4]) { c.moveTo(dot + 1.3, 56); c.arc(dot, 56, 1.3, 0, 7); }
            else { c.rect(208.6, 52, 2.5, 8); c.rect(212.9, 52, 2.5, 8); }
            c.fill();

            c.fillStyle = violet;
            const serif = {family: "Georgia, 'Times New Roman', serif", align: "left"};
            line(c, "N", 40, 52, 30, 25, {...serif, weight: "italic 700"});
            line(c, "o", 61, 48, 14, 15, {...serif, weight: 700});
            c.fillRect(61, 56.5, 9, 1.6);
            line(c, number, 76, 53, 44, 17, {...naskh, align: "left"});

            c.fillStyle = black;
            const sans = {family: "Helvetica, Arial, sans-serif", align: "left"};
            line(c, "Sid", 32, 104, 40, 24, {...sans, weight: 800});
            line(c, "E", 67.5, 106.1, 14, 15, {...sans, weight: 800});
            line(c, side, 55, 136, 30, 38, {...sans, weight: 800, align: "center"});

            // The mood stands where the small print was: a name of two words on two lines
            const words = name.split(/[ \u200c]/);
            if (words.length > 1) words.slice(0, 2).forEach((word, at) => line(c, word, 361, 106 + at * 23, 54, 20, naskh));
            else line(c, name, 361, 118, 56, 20, {...naskh, least: .5});

            c.fillStyle = red;
            const waits = lamp === "wait" ? state : [title, artist].filter(Boolean).join(" ، ");
            line(c, waits, W / 2, 175, w - 32, 21.5, {...naskh, least: .66});
        }

        /** "جاودان" in the manner of the old lettering: one thick pen, cut ends, and a last letter that underlines it all. */
        function logo(c, color) {
            c.save();
            c.strokeStyle = c.fillStyle = color;
            c.lineWidth = 6.2;
            c.lineJoin = "miter";
            const pen = (...points) => { c.beginPath(); points.forEach(([x, y]) => c.lineTo(x, y)); c.stroke(); };
            pen([334, 50], [357, 50], [337, 75.5], [321, 75.5], [321, 34]); // ج ا
            c.fillRect(340, 81, 6.4, 6.4);
            c.beginPath(); c.arc(300, 60, 9.2, 0, 7); c.stroke(); // و
            pen([309.2, 59], [309.2, 82]);
            pen([264, 46], [281, 62], [281, 75.5], [261, 75.5]); // د
            pen([251, 34], [251, 78.6]); // ا
            pen([239, 52], [239, 75.5], [152, 75.5], [152, 60]); // ن
            c.fillRect(225.5, 45, 6.4, 6.4);
            c.restore();
        }

        /** The station's archer in the rings of the old emblem. */
        function emblem(c, x, y, color, ground) {
            c.save();
            c.translate(x, y);
            c.strokeStyle = color; c.lineWidth = 1.5;
            for (const ring of [18.5, 16.4, 14.3]) { c.beginPath(); c.arc(0, 0, ring, 0, 7); c.stroke(); }
            c.scale(.88, .88);
            const figure = () => {
                c.beginPath(); c.arc(-4.8, -2.2, 2.6, 0, 7); c.fill(); c.stroke();
                c.beginPath(); // cloak, chest and the arm that holds the bow
                [[-12, 12.5], [-11.5, 6], [-7, 1.8], [-1.5, .6], [4.6, -5.6], [7.4, -7.4], [8.2, -4.8], [5, .2], [2, 3.6], [6.5, 8], [10, 12.5]].forEach(([x, y]) => c.lineTo(x, y));
                c.closePath(); c.fill(); c.stroke();
            };
            c.lineJoin = "round";
            c.fillStyle = c.strokeStyle = ground; c.lineWidth = 2; figure();
            const bow = () => { c.beginPath(); c.moveTo(-8.5, -11); c.bezierCurveTo(3, -13, 11, -9, 10.5, 1); c.bezierCurveTo(10.4, 4, 11, 6, 13, 7.6); c.stroke(); };
            c.lineWidth = 3.4; bow();
            c.fillStyle = c.strokeStyle = color; c.lineWidth = .3; figure();
            c.lineWidth = 1.6; bow();
            c.lineWidth = .7;
            c.beginPath(); c.moveTo(-8.5, -11); c.lineTo(-6.5, 2.4); c.lineTo(13, 7.6); c.moveTo(-6.5, 2.4); c.lineTo(10.5, -10.8); c.stroke();
            c.restore();
        }

        /** The long window is cut out, so the reels turn behind it; the smaller one between them has the scale. */
        function glass(c) {
            const {x, y, w, h, r} = windows, inner = scaleWindow;
            c.globalCompositeOperation = "destination-out";
            box(c, x, y, w, h, r);
            c.fill();
            c.globalCompositeOperation = "source-over";
            // Smoked shell around the hubs and the clear window
            c.save();
            box(c, x, y, w, h, r);
            c.clip();
            c.beginPath();
            c.rect(x, y, w, h);
            c.rect(inner.x, inner.y, inner.w, inner.h);
            for (const at of [supply, takeUp]) { c.moveTo(at + hub + 2, hubY); c.arc(at, hubY, hub + 2, 0, 7); }
            c.fillStyle = "#050505a6";
            c.fill("evenodd");
            c.fillStyle = shade(c, x, y, x + w * .62, y + h, [[0, "#ffffff2b"], [.3, "#ffffff0d"], [.31, "#ffffff00"], [.62, "#ffffff00"], [.63, "#ffffff12"], [.75, "#ffffff00"]]);
            c.fillRect(x, y, w, h);
            c.shadowColor = "#000"; c.shadowBlur = 9 * scale; c.shadowOffsetY = 2.5 * scale;
            c.lineWidth = 4; c.strokeStyle = "#000"; box(c, x, y, w, h, r); c.stroke();
            c.restore();
            c.lineWidth = 1.2; c.strokeStyle = "#b18f4e99";
            box(c, inner.x, inner.y, inner.w, inner.h, 2); c.stroke();
            c.strokeStyle = c.fillStyle = "#f3e6c4";
            c.lineWidth = .9;
            for (let mark = 0; mark <= 10; mark++) {
                const at = inner.x + 7 + mark * 7.8;
                c.beginPath(); c.moveTo(at, hubY - (mark % 5 ? 0 : 3)); c.lineTo(at, hubY + 4); c.stroke();
            }
            for (const [words, at] of [["100", 0], ["50", 5], ["0", 10]])
                line(c, words, inner.x + 7 + at * 7.8 + (at ? 0 : 4), hubY + 12, 30, 9.5, {weight: 400, family: "Helvetica, Arial, sans-serif"});
            c.lineWidth = 2.4;
            c.strokeStyle = gold(c, x, y, w, h);
            box(c, x, y, w, h, r);
            c.stroke();
        }

        /** Everything that does not turn: shell, label and lettering, with an open window. */
        function draw() {
            const picture = layer(), c = picture.getContext("2d"), night = dark();
            c.scale(scale, scale);
            // Shell in black lacquer with a gilt edge
            box(c, left, top, width, height, 15);
            c.fillStyle = shade(c, 0, top, 0, top + height, [[0, "#47484a"], [.05, "#232425"], [.3, "#0d0d0d"], [.75, "#020202"], [1, "#1c1c1c"]]);
            c.fill();
            c.lineWidth = 3;
            c.strokeStyle = gold(c, left, top, width, height);
            box(c, left + 1.5, top + 1.5, width - 3, height - 3, 13.5);
            c.stroke();
            c.lineWidth = 1;
            c.strokeStyle = "#ffffff24";
            box(c, left + 5, top + 5, width - 10, height - 10, 10.5);
            c.stroke();
            foot(c);
            for (const [x, y, turn] of [[20, 21, .5], [396, 21, 2], [20, 251, 1.2], [396, 251, .1]]) screw(c, x, y, 4.6, turn);
            label(c, night);
            glass(c);
            return picture;
        }

        /** One reel: what is wound on it, and its hub with six teeth. */
        function reel(c, x, radius, angle, blur) {
            const wound = c.createRadialGradient(x, hubY, hub, x, hubY, full);
            wound.addColorStop(0, "#4a3020"); wound.addColorStop(.5, "#38231a"); wound.addColorStop(1, "#2a1a13");
            c.beginPath(); c.arc(x, hubY, radius, 0, 7);
            c.fillStyle = wound; c.fill();
            c.lineWidth = .6; c.strokeStyle = "#0000003d";
            for (let ring = hub + 4; ring < radius - 1; ring += 5) { c.beginPath(); c.arc(x, hubY, ring, 0, 7); c.stroke(); }
            // Light lies still on the turning tape
            for (const [from, strength] of [[-2.2, "#ffe3b02e"], [.95, "#ffe3b01c"]]) {
                c.beginPath(); c.moveTo(x, hubY); c.arc(x, hubY, radius, from, from + .5); c.closePath();
                c.fillStyle = strength; c.fill();
            }
            c.lineWidth = 1.2; c.strokeStyle = "#8a6238";
            c.beginPath(); c.arc(x, hubY, radius, 0, 7); c.stroke();
            c.beginPath(); c.arc(x, hubY, hub, 0, 7);
            c.fillStyle = shade(c, x - hub, hubY - hub, x + hub, hubY + hub, [[0, "#fff3cd"], [.35, "#d3a95a"], [.6, "#8d6427"], [1, "#f1d694"]]);
            c.fill();
            c.beginPath(); c.arc(x, hubY, 20.5, 0, 7);
            c.fillStyle = "#070605"; c.fill();
            c.save();
            c.translate(x, hubY); c.rotate(angle);
            // Winding fast, the teeth melt into a ring
            const copies = blur > .15 ? 4 : 1;
            c.globalAlpha = 1 / copies + (copies > 1 ? .12 : 0);
            c.fillStyle = "#f1d694";
            for (let copy = 0; copy < copies; copy++) {
                for (let tooth = 0; tooth < 6; tooth++) { c.fillRect(-2.3, -21, 4.6, 7); c.rotate(Math.PI / 3); }
                c.rotate(blur * Math.PI / 12);
            }
            // Three marks on the rim make even slow turning visible
            c.fillStyle = "#3a2911";
            for (let mark = 0; mark < 3; mark++) { c.beginPath(); c.arc(0, -23.2, 1.5, 0, 7); c.fill(); c.rotate(2 * Math.PI / 3); }
            c.restore();
        }
        const clock = value => {
            const all = Math.max(0, Math.floor(value)), two = number => String(number).padStart(2, "0");
            return `${Math.floor(all / 60)}:${two(all % 60)}`.replace(/\d/g, digit => "۰۱۲۳۴۵۶۷۸۹"[digit]);
        };
        const radius = share => Math.sqrt(hub * hub + share * (full * full - hub * hub));

        function cassette(picture, offset, share, moving) {
            const c = context, {x, y, w, h, r} = windows;
            c.save();
            c.translate(offset, 0);
            c.save();
            box(c, x, y, w, h, r);
            c.clip();
            c.fillStyle = shade(c, 0, y, 0, y + h, dark() ? [[0, "#120c07"], [1, "#4a2c10"]] : [[0, "#2b241b"], [1, "#5d4a30"]]);
            c.fillRect(x, y, w, h);
            const blur = moving ? Math.min(1, Math.abs(velocity) / 2600) : 0;
            reel(c, supply, radius(1 - share), angles[0], blur);
            reel(c, takeUp, radius(share), angles[1], blur);
            c.restore();
            c.drawImage(picture, 0, 0, W, H);
            if (seconds >= 0 && moving) {
                c.fillStyle = "#e8b65a";
                const all = length;
                line(c, clock(seconds), W / 2 + (all ? 32 : 0), 219, 60, 14.5, {weight: 700});
                if (all) {
                    c.fillStyle = "#94783f";
                    line(c, "از", W / 2, 219, 20, 11, {weight: 500});
                    line(c, clock(all), W / 2 - 32, 219, 60, 14.5, {weight: 600});
                }
            }
            c.restore();
        }

        function paint() {
            context.setTransform(scale, 0, 0, scale, 0, 0);
            context.clearRect(0, 0, W, H);
            // The well of the deck
            box(context, 1, 1, W - 2, H - 2, 20);
            context.fillStyle = shade(context, 0, 0, 0, H, [[0, "#000"], [.7, "#0b0b0b"], [1, "#242424"]]);
            context.fill();
            context.save();
            context.clip();
            if (change?.slide > 0) {
                const way = 1 - (1 - change.slide) ** 3;
                cassette(old, -change.step * way * (W + 12), change.part, false);
                cassette(shown, change.step * (1 - way) * (W + 12), part, true);
            } else cassette(change ? old : shown, 0, part, true);
            context.restore();
        }

        const sounding = () => !!mood && player.wanted && !a.paused && a.readyState > 2;
        /** How far the mix has run; while it is paused the tape stands where it stood. */
        function place(step) {
            if (!mood) { part = length = 0; seconds = NaN; return false; }
            if (!entry || !player.wanted) return false;
            const at = Number(player.position(entry)), all = length = Number(entry.duration) || 0;
            seconds = at >= 0 ? (all > 0 ? Math.min(at, all) : at) : NaN;
            const target = seconds >= 0 && all > 0 ? seconds / all : 0;
            const near = Math.abs(target - part) < .002;
            part = near || !step ? target : part + (target - part) * Math.min(1, step * 4);
            return !near;
        }
        function tick(now) {
            frame = 0;
            if (!drawer.open || document.hidden) return;
            const step = Math.min(.05, (now - last) / 1000);
            last = now;
            if (change) {
                change.time += step;
                change.slide = Math.min(1, (change.time - change.wind) / .42);
                if (change.slide > 0 && change.part === undefined) {
                    change.part = part;
                    part = length = 0;
                    seconds = NaN;
                } else if (change.slide <= 0) {
                    part = Math.max(0, Math.min(1, part + change.step * step * .4));
                    seconds = Math.max(0, seconds + change.step * step * .4 * length);
                }
                if (change.slide >= 1) change = null;
            }
            const winding = change && change.slide <= 0;
            const goal = winding ? change.step * 6500 : sounding() ? speed : 0;
            velocity += (goal - velocity) * Math.min(1, step * (winding ? 9 : 7));
            if (!goal && Math.abs(velocity) < 3) velocity = 0;
            const settling = !change && place(step);
            // Side A: both hubs turn against the clock, the emptier one faster
            angles = [radius(1 - part), radius(part)].map((r, index) => (angles[index] - velocity * step / r) % (2 * Math.PI));
            paint();
            if (change || velocity || goal || settling) frame = requestAnimationFrame(tick);
        }
        function wake() {
            if (!drawer.open || !scale) return;
            if (calm.matches) {
                change = null; velocity = 0;
                place(0);
                paint();
            } else if (!frame) {
                last = performance.now();
                frame = requestAnimationFrame(tick);
            }
        }
        function redraw() {
            if (!scale) return;
            shown = draw();
            wake();
        }
        function measure() {
            const wide = canvas.clientWidth * Math.min(3, devicePixelRatio || 1);
            if (!wide || Math.round(wide) === canvas.width && scale) return;
            canvas.width = Math.round(wide); canvas.height = Math.round(wide * H / W);
            scale = canvas.width / W;
            old = null; change = null;
            redraw();
        }
        new ResizeObserver(measure).observe(canvas);
        new MutationObserver(redraw).observe(document.documentElement, {attributes: true, attributeFilter: ["data-theme"]});
        document.fonts && Promise.allSettled([document.fonts.load("700 20px VZ"), document.fonts.load("700 20px JavdanNaskh", "جاودان")]).then(redraw);
        for (const name of ["playing", "pause", "waiting", "emptied"]) a.addEventListener(name, wake);
        document.addEventListener("visibilitychange", wake);
        setInterval(wake, 1000);

        return {
            wake,
            write(next) {
                if (Object.keys(next).every(key => next[key] === text[key])) return wake();
                text = next;
                redraw();
            },
            /** Takes the cassette out for the next one (1) or the one before (-1), after winding if asked. */
            change(step, winds) {
                if (!drawer.open || calm.matches || !shown) return;
                old = change && change.slide <= 0 ? old : shown;
                change = {step, time: 0, wind: winds ? .5 : 0, slide: 0};
            },
        };
    })();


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
        const on = !!mood && player.wanted, state = id("st").textContent;
        id("tapePlay").setAttribute("aria-pressed", on);
        id("tapePause").setAttribute("aria-pressed", !!mood && !on);
        id("tapePause").disabled = !mood;
        for (const [key, step, title] of [["tapeBack", -1, "کاست قبلی"], ["tapeNext", 1, "کاست بعدی"]]) {
            const other = mood && ready.length > 1 ? nameOf(beside(step)) : "";
            id(key).disabled = !other;
            id(key).setAttribute("aria-label", other ? `${title}: ${other}` : title);
            if (id(key).lastElementChild.textContent !== other) id(key).lastElementChild.textContent = other;
        }
        tape.write(mood ? {name, title: title || name, artist, side: String(moods.findIndex(([key]) => key === mood) + 1),
            number: track.number ? track.number.toLocaleString("fa-IR") : "", state: on ? state : "مکث", lamp: !on ? "" : state === "در حال پخش" ? "on" : "wait"}
            : {name: "", title: "یک حال‌وهوا را انتخاب کن", artist: "", side: "", number: "", state: "", lamp: ""});
    }
    // The page's own status line changes with every step of the player.
    let running = false;
    document.addEventListener("javdan:player", event => {
        if (!event.detail) {
            mood = entry = null;
            clearTimeout(poll);
        }
        // Another song may have begun during a pause.
        if (mood && player.wanted && !running && entry) follow();
        running = !!mood && player.wanted;
        // The lock screen's keys for the previous and next song change the cassette too.
        for (const [action, step] of [["previoustrack", -1], ["nexttrack", 1]])
            try { navigator.mediaSession.setActionHandler(action, mood && ready.length > 1 ? () => wind(step) : null); } catch { /* not known here */ }
        show();
    });
    setInterval(refresh, 1000);
    show();
})();
