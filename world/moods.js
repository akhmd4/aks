// The drawer "حال‌وهوای تو". Each mood is a small continuous station of its own beside the antenna:
// nothing to download and no list of songs. Its cassette deck works like a radio's: pause stops the sound, play joins
// the running tape again, and the two winding keys change to the cassette before or after.
//
// The phone apps show this same page. There the app's own player makes the sound: it passes itself as `player`, and
// what it plays through the function that comes back.
window.javdanMoods = (stations, player, app) => {
    if (!Object.values(stations).some(station => station.stream)) return;

    const id = name => document.getElementById(name);
    let mood = null, track = {}, entry = null, notice = "", poll;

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
        <div id="moodDeck"><div id="moodMachine"><canvas id="moodTape" aria-hidden="true"></canvas>
                <button type="button" id="tapeZero" aria-label="صفر کردن شمارنده"></button></div>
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
        #radio #moodSheet > * + * { margin-top: 14px; }
        #moodWindow { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
        #moodDeck { position: relative; display: grid; gap: 14px; justify-items: center; }
        /* The cassette keeps its true proportions and gives way first where the screen is low. */
        #moodMachine { position: relative; width: min(100%, 43dvh, 400px); }
        #moodTape { display: block; width: 100%; aspect-ratio: 416 / 330; }
        /* The counter's key is drawn on the canvas; this is the place to touch it. */
        :root[data-theme] #radio #moodSheet #tapeZero { position: absolute; top: 0; right: 0; width: max(44px, 14.5%); height: max(44px, 17.6%); min-height: 0; padding: 0;
            border: 0; border-radius: 14px; background: none !important; box-shadow: none !important; touch-action: manipulation; }
        /* One gold, one thickness and one curve for everything in the drawer. */
        :root[data-theme] #radio #moodSheet { --gilt: linear-gradient(118deg, #8f6d38, #ecd8a8 26%, #b99659 46%, #f6e8c4 66%, #a8854a 84%, #8f6d38);
            --lacquer: linear-gradient(178deg, #2c2c2d, #151515 16%, #070707 60%, #101010); --lettering: #ecd9ae; }
        :root[data-theme] #radio :is(#moodTransport, #moodKeys button, #moodLive, #moodClose) { border: 1px solid transparent !important; box-shadow: 0 2px 6px #0000003d !important; }
        #moodTransport { display: grid; grid-template-columns: repeat(4, 1fr); width: 100%; height: 56px; overflow: hidden;
            border-radius: 16px; background: var(--lacquer) padding-box, var(--gilt) border-box; }
        /* Four keys in one bar, parted by hairlines that fade at both ends */
        :root[data-theme] #radio #moodTransport button { display: grid; place-content: center; justify-items: center; gap: 2px; min-width: 0; height: 100%;
            color: var(--lettering) !important; border: 0; border-radius: 0; box-shadow: none; transition: background-color .2s;
            background: linear-gradient(transparent 12%, #c9a96a66 50%, transparent 88%) right / 1px 100% no-repeat !important; }
        :root[data-theme] #radio #moodTransport button:last-child { background: none !important; }
        :root[data-theme] #radio #moodTransport button:active { background-color: #ffffff12 !important; }
        :root[data-theme] #radio #moodTransport button[aria-pressed=true] { color: #fff3d2 !important;
            background: linear-gradient(transparent 12%, #c9a96a66 50%, transparent 88%) right / 1px 100% no-repeat,
                radial-gradient(ellipse 62% 78% at 50% 108%, #b27a2ccc, #5a371266 55%, transparent) !important; }
        #radio #moodSheet #moodTransport svg { width: 19px; height: 19px; color: inherit; }
        #moodTransport small { max-width: 100%; font-size: 11.5px; font-weight: 450; line-height: 1.35; opacity: .72; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        #moodTransport small:empty { display: none; }
        #radio #moodSheet #moodKeys { grid-template-columns: repeat(5, 1fr); gap: 7px; }
        :root[data-theme] #radio #moodSheet #moodKeys button { display: flex; flex-direction: column; justify-content: center; align-items: center;
            gap: 5px; min-width: 0; min-height: 86px; padding: 6px 0; border-radius: 16px; color: var(--lettering) !important;
            background: var(--lacquer) padding-box, var(--gilt) border-box !important; }
        #radio #moodSheet #moodKeys svg { width: 26px; height: 26px; stroke-width: 1.15; color: inherit; }
        #radio #moodSheet #moodKeys b { font-size: 12px; font-weight: 550; line-height: 1.4; white-space: nowrap; }
        #moodKeys small { font-size: 10.5px; line-height: 1.2; }
        #moodKeys small:empty { display: none; }
        :root[data-theme] #radio #moodSheet #moodKeys button[aria-pressed=true] { color: #fff3d2 !important;
            background: radial-gradient(ellipse 90% 70% at 50% 108%, #b27a2c, #40270f 62%, #0d0906) padding-box, var(--gilt) border-box !important; }
        :root[data-theme] #radio #moodSheet :is(#moodKeys, #moodTransport) button:disabled { opacity: 1; }
        #moodSheet button:disabled > * { opacity: .42; }
        #radio #moodSheet #moodDeck { margin-top: 4px; }
        #radio #moodSheet #moodLive { display: none; height: 50px; margin-top: 14px !important; border-radius: 16px; font-size: 15px; font-weight: 600; }
        #radio #moodSheet.playing #moodLive { display: flex; }
        @media (max-height: 740px) {
            #radio #moodSheet > * + * { margin-top: 10px; }
            :root[data-theme] #radio #moodSheet #moodKeys button { min-height: 64px; gap: 2px; padding: 4px 0; }
            #radio #moodSheet #moodKeys svg { width: 22px; height: 22px; }
            #radio #moodSheet #moodKeys small { display: none; }
            #moodTransport { height: 52px; }
            #radio #moodSheet #moodLive { height: 46px; margin-top: 10px !important; }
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
        notice = "";
        player.tune({id: name, ...stations[name], track: description()});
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
    const status = () => player.state || id("st").textContent;
    const description = () => ({title: track.title || nameOf(mood), artist: track.artist || "رادیو جاودان", album: nameOf(mood)});

    /**
     * A long mix can carry its songs in the custom field `tracklist`, as programmes on the antenna do:
     * [{"start": 0, "end": 245, "title": "…", "artist": "…"}, …] in seconds. Otherwise the mix has one title.
     */
    function songOf({song, ...entry}) {
        const whole = {title: song.title || song.text || "", artist: song.artist || "", number: entry.number};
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
        if (next.title === track.title && next.artist === track.artist && next.number === track.number) return;
        track = next;
        player.describe(description());
        show();
    }

    // ---- The cassette, drawn on canvas ----

    const tape = (() => {
        // Units: a cassette is 100.4 × 63.8 mm and its hubs stand 42.5 mm apart; four units are one millimetre.
        // Above it the deck carries its badge and the counter.
        const W = 416, H = 272, panel = 58, left = 8, top = 9, width = 400, height = 254, hubY = 118;
        // The shape follows an Iranian music cassette of the 1970s: window with round ends, small scale window between the hubs.
        const supply = W / 2 - 85, takeUp = W / 2 + 85, hub = 26, full = 86;
        const windows = {x: supply - 34, y: hubY - 34, w: 238, h: 68, r: 34}, scaleWindow = {x: W / 2 - 46, y: hubY - 25, w: 92, h: 50};
        const speed = 190; // 4.76 cm of tape per second
        const canvas = id("moodTape"), context = canvas.getContext("2d");
        const calm = matchMedia("(prefers-reduced-motion: reduce)");
        const a = id("a");
        let scale = 0, text = {}, shown = null, old = null, change = null, frame = 0, last = 0;
        let velocity = 0, angles = [0, 0], part = 0, seconds = NaN, length = 0;

        const layer = height => Object.assign(document.createElement("canvas"), {width: canvas.width, height: Math.round(height * scale)});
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
        const gold = (c, x, y, w, h) => shade(c, x, y, x + w, y + h, [[0, "#8f6d38"], [.26, "#ecd8a8"], [.46, "#b99659"],
            [.66, "#f6e8c4"], [.84, "#a8854a"], [1, "#8f6d38"]]);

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

        /** Below the label: rollers and the thicker part with its holes, all in lacquer with fine gold rims. */
        function foot(c) {
            const y = 207, end = top + height - 2;
            const rim = (x, at, r, width, color) => { c.beginPath(); c.arc(x, at, r, 0, 7); c.lineWidth = width; c.strokeStyle = color; c.stroke(); };
            for (const x of [48, W - 48]) {
                c.beginPath(); c.arc(x, 232.5, 14.5, 0, 7);
                c.fillStyle = shade(c, x - 14, 218, x + 14, 247, [[0, "#3a3a3b"], [.5, "#121212"], [1, "#050505"]]); c.fill();
                rim(x, 232.5, 14.5, 1.3, gold(c, x - 15, 218, 30, 30));
                rim(x, 232.5, 10.5, .6, "#d9bd8577");
                c.beginPath(); c.arc(x, 232.5, 3.6, 0, 7); c.fillStyle = gold(c, x - 4, 229, 8, 8); c.fill();
                c.beginPath(); c.arc(x, 232.5, 1.4, 0, 7); c.fillStyle = "#0a0806"; c.fill();
            }
            c.beginPath();
            c.moveTo(82, end); c.lineTo(89, y); c.lineTo(W - 89, y); c.lineTo(W - 82, end);
            c.closePath();
            c.fillStyle = shade(c, 0, y, 0, end, [[0, "#29292a"], [.12, "#151515"], [1, "#070707"]]);
            c.fill();
            c.lineWidth = .8; c.strokeStyle = "#c9a96a99"; c.stroke();
            for (const x of [124, W - 124]) { c.beginPath(); c.arc(x, 246, 6.2, 0, 7); hole(); }
            for (const x of [166, W - 166]) { box(c, x - 4.5, 241, 9, 10, 2.2); hole(); }
            screw(c, W / 2, 246, 2.8, .8);
            function hole() {
                c.fillStyle = "#000"; c.fill();
                c.lineWidth = .8; c.strokeStyle = "#c9a96acc"; c.stroke();
            }
        }

        /** The label of the old tape in gold: lettering, emblem and colours keep their places. */
        function label(c, night) {
            const x = 23, y = 19, w = W - 46, h = 181, cut = 17;
            const outline = (inset, corner) => {
                const x0 = x + inset, y0 = y + inset, x1 = x + w - inset, y1 = y + h - inset, c0 = cut - .586 * inset;
                c.beginPath();
                c.moveTo(x0 + c0, y0); c.lineTo(x1 - c0, y0); c.lineTo(x1, y0 + c0);
                c.arcTo(x1, y1, x0, y1, corner); c.arcTo(x0, y1, x0, y0, corner); c.lineTo(x0, y0 + c0);
                c.closePath();
            };
            outline(0, 5);
            // Satin champagne gold: one broad light, no stripes
            c.fillStyle = night
                ? shade(c, x, y, x + w, y + h, [[0, "#cdab69"], [.36, "#e8d09a"], [.7, "#d6b778"], [1, "#c9a564"]])
                : shade(c, x, y, x + w, y + h, [[0, "#ead29a"], [.36, "#fbf0cf"], [.7, "#f0dcab"], [1, "#e2c688"]]);
            c.fill();
            c.lineWidth = .8; c.strokeStyle = "#7a5a2acc"; outline(0, 5); c.stroke();
            c.lineWidth = .6; c.strokeStyle = "#7a5a2a88"; outline(4, 3); c.stroke();

            const green = "#0a4427", red = night ? "#7a1005" : "#8f1a0a", black = "#1c160d", violet = "#43246f";
            const naskh = {family: "JavdanNaskh, 'Noto Naskh Arabic', 'Geeza Pro', serif"}, {name, title, artist, state, lamp, side, number} = text;
            logo(c, green);
            emblem(c, 176, 48, night ? "#a82a0c" : "#c23c14", night ? "#e6c77c" : "#fbe6ae");

            // In place of the circled P: what the tape is doing
            c.strokeStyle = black;
            c.lineWidth = .9;
            c.beginPath(); c.arc(208, 57, 7.2, 0, 7); c.stroke();
            c.fillStyle = lamp === "on" ? green : lamp ? red : black;
            c.beginPath();
            if (lamp === "on") { c.moveTo(206, 53.6); c.lineTo(212, 57); c.lineTo(206, 60.4); }
            else if (lamp) for (const dot of [204.6, 208, 211.4]) { c.moveTo(dot + 1, 57); c.arc(dot, 57, 1, 0, 7); }
            else { c.rect(205.4, 54, 1.8, 6); c.rect(208.8, 54, 1.8, 6); }
            c.fill();

            c.fillStyle = violet;
            const serif = {family: "Georgia, 'Times New Roman', serif", align: "left"};
            line(c, "N", 41, 50, 30, 21, {...serif, weight: "italic 400"});
            line(c, "o", 58.5, 46.5, 14, 12.5, {...serif, weight: 400});
            c.fillRect(58.5, 53.4, 7, .9);
            line(c, number, 72, 51, 44, 15.5, {...naskh, align: "left"});

            c.fillStyle = black;
            const sans = {family: "'Helvetica Neue', Helvetica, Arial, sans-serif", weight: 500};
            line(c, "Sid", 62.5, 104, 40, 18.5, {...sans, align: "right"});
            line(c, "E", 63.5, 105.6, 14, 12, {...sans, align: "left"});
            line(c, side, 53, 129, 30, 29, sans);

            // The mood stands where the small print was: a name of two words on two lines
            const words = name.split(/[ \u200c]/);
            if (words.length > 1) words.slice(0, 2).forEach((word, at) => line(c, word, 358, 107 + at * 21, 50, 18, naskh));
            else line(c, name, 358, 118, 50, 17.5, {...naskh, least: .5});

            c.fillStyle = red;
            const waits = lamp === "wait" ? state : [title, artist].filter(Boolean).join(" ، ");
            line(c, waits, W / 2, 175, w - 44, 19, {...naskh, least: .66});
        }

        /** "جاودان" in the manner of the old lettering: one thick pen, cut ends, and a last letter that underlines it all. */
        function logo(c, color, thickness = 4.3) {
            c.save();
            c.strokeStyle = c.fillStyle = color;
            c.lineWidth = thickness;
            /** One stroke through the given points, its corners rounded by the pen. */
            const pen = (round, first, ...points) => {
                c.beginPath(); c.moveTo(...first);
                points.forEach((point, at) => points[at + 1] ? c.arcTo(...point, ...points[at + 1], round) : c.lineTo(...point));
                c.stroke();
            };
            const point = thickness * .95;
            const dot = (x, y) => { c.beginPath(); c.moveTo(x, y - point); c.lineTo(x + point, y); c.lineTo(x, y + point); c.lineTo(x - point, y); c.fill(); };
            pen(4, [333, 51], [357, 51], [338, 76], [321, 76], [321, 33]); // ج ا
            dot(341, 86);
            c.beginPath(); c.arc(300, 62, 8.6, 0, 7); c.stroke(); // و
            pen(9, [308.6, 61], [308.6, 83], [296, 83]);
            pen(6, [266, 47], [282, 62], [282, 76], [262, 76]); // د
            pen(0, [252, 33], [252, 78.1]); // ا
            pen(8, [240, 52], [240, 76], [148, 76], [148, 60]); // ن
            dot(225, 53);
            c.restore();
        }

        /** The station's archer in the rings of the old emblem. */
        function emblem(c, x, y, color, ground) {
            c.save();
            c.translate(x, y);
            c.strokeStyle = color; c.lineWidth = .9;
            for (const ring of [18.4, 16.4, 14.4]) { c.beginPath(); c.arc(0, 0, ring, 0, 7); c.stroke(); }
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
            c.lineWidth = 1.2; bow();
            c.lineWidth = .5;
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
            c.lineWidth = .7; c.strokeStyle = "#d9bd8588";
            box(c, inner.x, inner.y, inner.w, inner.h, 2); c.stroke();
            c.strokeStyle = c.fillStyle = "#efe2c2";
            c.lineWidth = .6;
            for (let mark = 0; mark <= 10; mark++) {
                const at = inner.x + 7 + mark * 7.8;
                c.beginPath(); c.moveTo(at, hubY - (mark % 5 ? 0 : 3)); c.lineTo(at, hubY + 4); c.stroke();
            }
            for (const [words, at] of [["100", 0], ["50", 5], ["0", 10]])
                line(c, words, inner.x + 7 + at * 7.8 + (at ? 0 : 4), hubY + 12, 30, 8, {weight: 400, family: "Helvetica, Arial, sans-serif"});
            c.lineWidth = 1.5;
            c.strokeStyle = gold(c, x, y, w, h);
            box(c, x, y, w, h, r);
            c.stroke();
        }

        /** Everything that does not turn: shell, label and lettering, with an open window. */
        function draw() {
            const picture = layer(H), c = picture.getContext("2d"), night = dark();
            c.scale(scale, scale);
            // Shell in black lacquer with a gilt edge
            box(c, left, top, width, height, 15);
            c.fillStyle = shade(c, 0, top, 0, top + height, [[0, "#333334"], [.06, "#1c1c1d"], [.3, "#0b0b0b"], [.75, "#020202"], [1, "#1c1c1c"]]);
            c.fill();
            c.lineWidth = 1.7;
            c.strokeStyle = gold(c, left, top, width, height);
            box(c, left + .9, top + .9, width - 1.8, height - 1.8, 14);
            c.stroke();
            c.lineWidth = .6;
            c.strokeStyle = "#d9bd8566";
            box(c, left + 4.5, top + 4.5, width - 9, height - 9, 11);
            c.stroke();
            foot(c);
            for (const [x, y, turn] of [[20.5, 21.5, .5], [395.5, 21.5, 2], [20.5, 250.5, 1.2], [395.5, 250.5, .1]]) screw(c, x, y, 3.4, turn);
            label(c, night);
            glass(c);
            return picture;
        }

        // ---- The deck's own front above the tape: badge and counter ----

        const archer = Object.assign(new Image(), {src: "archer-gold.webp"});
        archer.onload = () => redraw();
        const drums = {x: 272, y: 14, w: 16.4, h: 30, at: [0, 17.2, 41.6, 58.8], bases: [10, 10, 6, 10]}, zero = {x: 368, y: 17, w: 26, h: 24};
        let front = null, pressed = false, listened = 0, ran = false, seen = Date.now(), lag = [0, 0, 0, 0];

        /** The badge is metal set on lacquer, unlike the printed label of the tape: the archer in relief and raised letters. */
        function badge(c) {
            const x = 34, y = panel / 2, r = 23.5;
            const ring = (radius, width, color) => { c.beginPath(); c.arc(x, y, radius, 0, 7); c.lineWidth = width; c.strokeStyle = color; c.stroke(); };
            c.save();
            c.shadowColor = "#000"; c.shadowBlur = 5 * scale; c.shadowOffsetY = 1.6 * scale;
            c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = "#0a0806"; c.fill();
            c.restore();
            const enamel = c.createRadialGradient(x - 5, y - 8, 1, x, y, r);
            enamel.addColorStop(0, "#3b2a14"); enamel.addColorStop(.55, "#140e08"); enamel.addColorStop(1, "#050403");
            c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = enamel; c.fill();
            if (archer.naturalWidth) c.drawImage(archer, x - 20.4, y - 20.4, 40.8, 40.8);
            ring(r - .9, 1.8, gold(c, x - r, y - r, 2 * r, 2 * r));
            ring(r - 2.5, .5, "#5f421a");

            c.save();
            c.translate(-3.5, 1.4);
            c.scale(.45, .45);
            const raised = (dx, dy, color, thickness) => { c.save(); c.translate(dx, dy); logo(c, color, thickness); c.restore(); };
            c.save();
            c.shadowColor = "#000"; c.shadowBlur = 4 * scale; c.shadowOffsetY = 1.4 * scale;
            raised(1, 1.8, "#4a3212", 6.4);
            c.restore();
            raised(-.7, -.9, "#fff4d0", 5.8);
            raised(0, 0, shade(c, 148, 33, 357, 90, [[0, "#a27a3c"], [.24, "#f1dca9"], [.45, "#c69f5c"], [.64, "#fbedc8"], [.84, "#b58c4b"], [1, "#e3c68c"]]), 5.6);
            c.restore();
        }

        /** Everything on the front that stands still. */
        function drawFront() {
            const picture = layer(panel), c = picture.getContext("2d");
            c.scale(scale, scale);
            c.fillStyle = shade(c, 0, 0, 0, panel, [[0, "#3a3a3b"], [.05, "#222223"], [.5, "#131313"], [1, "#0a0a0a"]]);
            c.fillRect(0, 0, W, panel);
            c.fillStyle = shade(c, 0, 0, W, 0, [[0, "#c9a96a00"], [.12, "#ecd8a8"], [.5, "#b99659"], [.88, "#ecd8a8"], [1, "#c9a96a00"]]);
            c.fillRect(0, panel - .9, W, .9);
            badge(c);
            // The counter's window, let into the front
            const {x, y, w, h, at} = drums, width = at[3] + w;
            box(c, x - 4, y - 4, width + 8, h + 8, 6);
            c.fillStyle = "#000"; c.fill();
            c.lineWidth = 1.4; c.strokeStyle = gold(c, x - 4, y - 4, width + 8, h + 8); c.stroke();
            c.fillStyle = "#e3bd74";
            for (const dot of [-4.5, 4.5]) { c.beginPath(); c.arc(x + (at[1] + w + at[2]) / 2, y + h / 2 + dot, 1.3, 0, 7); c.fill(); }
            return picture;
        }

        /** Where each drum stands. The last one turns within the second, and takes the next along when it passes nine. */
        function positions() {
            const whole = Math.floor(listened), late = calm.matches ? 0 : Math.max(0, (listened - whole - .55) / .45);
            const digits = [Math.floor(whole / 600) % 10, Math.floor(whole / 60) % 10, Math.floor(whole / 10) % 6, whole % 10];
            let roll = late * late * (3 - 2 * late);
            for (let drum = 3; drum >= 0; drum--) {
                const full = digits[drum] === drums.bases[drum] - 1;
                digits[drum] += roll;
                if (!full) roll = 0;
            }
            return digits;
        }
        function counter(c) {
            const {x, y, w, h, at, bases} = drums, middle = y + h / 2, winds = change && change.slide <= 0;
            // Latin numbers as on the old decks; the mix's own time stands on the tape in Persian ones
            const figures = {weight: 600, family: "'Helvetica Neue', Helvetica, Arial, sans-serif"};
            const step = 25; // from one number to the next on a drum
            positions().forEach((position, drum) => {
                const place = position + lag[drum], number = Math.floor(place), rest = place - number, base = bases[drum], from = x + at[drum];
                c.save();
                c.beginPath(); c.rect(from, y, w, h); c.clip();
                c.fillStyle = "#1d1b18"; c.fillRect(from, y, w, h);
                c.fillStyle = drum > 1 ? "#ecc67c" : "#fbf3df";
                // Spinning fast, the numbers run into each other
                const copies = winds && drum > 0 ? [-.24, 0, .24] : [0];
                c.globalAlpha = copies.length > 1 ? .42 : 1;
                for (const copy of copies) for (let next = -1; next <= 1; next++)
                    line(c, String(((number + next) % base + base) % base), from + w / 2, middle + .8 + (next - rest + copy) * step, 30, 21, figures);
                c.globalAlpha = 1;
                // The drum is round: dark towards both edges, a soft light above the middle
                c.fillStyle = shade(c, 0, y, 0, y + h, [[0, "#000000f0"], [.2, "#0000008c"], [.36, "#ffffff17"], [.5, "#00000000"], [.8, "#0000008c"], [1, "#000000f0"]]);
                c.fillRect(from, y, w, h);
                c.restore();
            });
            // The key that takes the drums back to zero
            const key = zero, down = pressed ? 1.3 : 0;
            c.save();
            if (!pressed) { c.shadowColor = "#000"; c.shadowBlur = 4 * scale; c.shadowOffsetY = 2 * scale; }
            box(c, key.x, key.y + down, key.w, key.h, 6.5);
            c.fillStyle = shade(c, 0, key.y, 0, key.y + key.h, pressed ? [[0, "#080808"], [1, "#232323"]] : [[0, "#4a4a4b"], [.16, "#262627"], [1, "#0c0c0c"]]);
            c.fill();
            c.restore();
            c.lineWidth = 1.3; c.strokeStyle = gold(c, key.x, key.y, key.w, key.h); c.stroke();
            c.fillStyle = "#ecd8a8";
            line(c, "0", key.x + key.w / 2, key.y + down + key.h / 2 + .6, 20, 14.5, figures);
        }
        /** The time heard since the key was last pressed, also while nobody looks at the deck. */
        function tally() {
            const now = Date.now();
            if (ran) listened += Math.max(0, now - seen) / 1000;
            seen = now;
            ran = sounding();
        }
        function toZero() {
            tally();
            if (!calm.matches) lag = positions().map((position, drum) => (position + lag[drum]) % drums.bases[drum]);
            listened = 0;
            wake();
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
            c.lineWidth = .8; c.strokeStyle = "#9a7446";
            c.beginPath(); c.arc(x, hubY, radius, 0, 7); c.stroke();
            c.beginPath(); c.arc(x, hubY, hub, 0, 7);
            c.fillStyle = shade(c, x - hub, hubY - hub, x + hub, hubY + hub, [[0, "#f9eecd"], [.36, "#cfae70"], [.62, "#94733d"], [1, "#ecd8a8"]]);
            c.fill();
            c.beginPath(); c.arc(x, hubY, 23.6, 0, 7);
            c.lineWidth = .6; c.strokeStyle = "#5f421a99"; c.stroke();
            c.beginPath(); c.arc(x, hubY, 21, 0, 7);
            c.fillStyle = "#070605"; c.fill();
            c.save();
            c.translate(x, hubY); c.rotate(angle);
            // Winding fast, the teeth melt into a ring
            const copies = blur > .15 ? 4 : 1;
            c.globalAlpha = 1 / copies + (copies > 1 ? .12 : 0);
            c.fillStyle = "#ecd8a8";
            for (let copy = 0; copy < copies; copy++) {
                for (let tooth = 0; tooth < 6; tooth++) { c.fillRect(-1.5, -21.4, 3, 6.4); c.rotate(Math.PI / 3); }
                c.rotate(blur * Math.PI / 12);
            }
            // Three marks on the rim make even slow turning visible
            c.fillStyle = "#3a2911";
            for (let mark = 0; mark < 3; mark++) { c.beginPath(); c.arc(0, -23.6, 1, 0, 7); c.fill(); c.rotate(2 * Math.PI / 3); }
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
                line(c, clock(seconds), W / 2 + (all ? 32 : 0), 223, 60, 13.5, {weight: 500});
                if (all) {
                    c.fillStyle = "#94783f";
                    line(c, "از", W / 2, 223, 20, 10, {weight: 500});
                    line(c, clock(all), W / 2 - 32, 223, 60, 13.5, {weight: 400});
                }
            }
            c.restore();
        }

        function paint() {
            context.setTransform(scale, 0, 0, scale, 0, 0);
            context.clearRect(0, 0, W, panel + H);
            // The well of the deck
            box(context, 1, 1, W - 2, panel + H - 2, 20);
            context.fillStyle = shade(context, 0, panel, 0, panel + H, [[0, "#000"], [.7, "#0b0b0b"], [1, "#242424"]]);
            context.fill();
            context.save();
            context.clip();
            context.drawImage(front, 0, 0, W, panel);
            counter(context);
            context.beginPath(); context.rect(0, panel, W, H); context.clip();
            context.translate(0, panel);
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
            tally();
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
            // The drums run with the winding tape and then come back to the time that was really heard.
            lag = lag.map((away, drum) => winding ? (away + change.step * step * [2, 6, 13, 27][drum]) % drums.bases[drum]
                : Math.abs(away) < .01 ? 0 : away * Math.exp(-6 * step));
            velocity += (goal - velocity) * Math.min(1, step * (winding ? 9 : 7));
            if (!goal && Math.abs(velocity) < 3) velocity = 0;
            const settling = !change && place(step);
            // Side A: both hubs turn against the clock, the emptier one faster
            angles = [radius(1 - part), radius(part)].map((r, index) => (angles[index] - velocity * step / r) % (2 * Math.PI));
            paint();
            if (change || velocity || goal || settling || lag.some(Boolean)) frame = requestAnimationFrame(tick);
        }
        function wake() {
            tally();
            if (!drawer.open || !scale) return;
            if (calm.matches) {
                change = null; velocity = 0; lag = [0, 0, 0, 0];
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
            front = drawFront();
            wake();
        }
        function measure() {
            const wide = canvas.clientWidth * Math.min(3, devicePixelRatio || 1);
            if (!wide || Math.round(wide) === canvas.width && scale) return;
            canvas.width = Math.round(wide); canvas.height = Math.round(wide * (panel + H) / W);
            scale = canvas.width / W;
            old = null; change = null;
            redraw();
        }
        new ResizeObserver(measure).observe(canvas);
        new MutationObserver(redraw).observe(document.documentElement, {attributes: true, attributeFilter: ["data-theme"]});
        document.fonts && Promise.allSettled([document.fonts.load("700 20px VZ"), document.fonts.load("700 20px JavdanNaskh", "جاودان")]).then(redraw);
        id("tapeZero").onclick = toZero;
        for (const name of ["pointerdown", "pointerup", "pointercancel", "pointerleave"])
            id("tapeZero").addEventListener(name, () => { pressed = name === "pointerdown"; wake(); });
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
        put("moodState", notice || mood ? [name, notice || status()].filter(Boolean).join(" · ") : "کانال‌های کوچک رادیو، جدا از پخش زنده");
        put("moodSong", mood ? title || name : "یک حال‌وهوا را انتخاب کن");
        put("moodBy", artist);
        put("moodTitle", title || name);
        id("moodTitle").className = title.length > 22 ? "long" : "";
        put("moodArtist", artist);
        put("moodName", name);
        const on = !!mood && player.wanted, state = notice || status();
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
            number: track.number ? track.number.toLocaleString("fa-IR") : "", state: on || notice ? state : "مکث",
            lamp: notice ? "wait" : !on ? "" : state === "در حال پخش" ? "on" : "wait"}
            : {name: "", title: notice || app?.idle || "یک حال‌وهوا را انتخاب کن", artist: "", side: "", number: "", state: "", lamp: ""});
    }
    // The page's own status line changes with every step of the player.
    let running = false;
    document.addEventListener("javdan:player", event => {
        if (!event.detail && !app) {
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
    if (app) app.show = (name, heard, message = "") => {
        if (name !== mood && name) tape.change(1);
        mood = name;
        entry = heard;
        notice = message;
        track = heard ? songOf(heard) : {};
        show();
    };
    show();
};

if (!window.javdanApp) {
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
    window.javdanMoods(stations, window.javdanPlayer);
}
