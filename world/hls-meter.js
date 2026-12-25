// Read only the AAC packets already delivered to the native HLS player.
(() => {
    const ptsCycle = 2 ** 33;
    const ptsRate = 90000;
    // Turns the average of a rectified sine into its RMS, as VU meters are calibrated.
    const sineRMS = Math.PI / 2 / Math.SQRT2;

    function readPTS(bytes, start) {
        return (bytes[start] & 14) * 2 ** 29 +
            bytes[start + 1] * 2 ** 22 + (bytes[start + 2] & 254) * 2 ** 14 +
            bytes[start + 3] * 2 ** 7 + (bytes[start + 4] >> 1);
    }

    function extractAAC(bytes) {
        if (!bytes.length || bytes.length % 188) throw Error("Incomplete TS");
        const audio = new Uint8Array(bytes.length);
        let pid = -1, length = 0, pts;
        for (let pos = 0; pos < bytes.length; pos += 188) {
            if (bytes[pos] !== 0x47) throw Error("TS sync");
            const flags = bytes[pos + 3];
            if (!(flags & 16)) continue;
            const id = (bytes[pos + 1] & 31) * 256 + bytes[pos + 2];
            let start = pos + 4;
            if (flags & 32) start += bytes[start] + 1;
            if (start >= pos + 188) continue;
            if (bytes[pos + 1] & 64) {
                // MPEG audio PES stream ids are 0xc0–0xdf. Skip PAT, PMT and ID3.
                if (bytes[start] || bytes[start + 1] || bytes[start + 2] !== 1 ||
                    (bytes[start + 3] & 224) !== 192) continue;
                if (pid === -1) pid = id;
                if (id !== pid) continue;
                if (pts === undefined && (bytes[start + 7] & 128))
                    pts = readPTS(bytes, start + 9);
                start += 9 + bytes[start + 8];
            }
            if (id !== pid || start >= pos + 188) continue;
            audio.set(bytes.subarray(start, pos + 188), length);
            length += pos + 188 - start;
        }
        if (length < 7 || audio[0] !== 255 || (audio[1] & 246) !== 240) throw Error("Missing ADTS");
        if (!Number.isFinite(pts)) throw Error("Missing audio timestamp");
        return {pts, audio: audio.buffer.slice(0, length)};
    }

    // Store only the per-channel average and peak for each 20 ms of playback.
    function envelope(buffer) {
        if (buffer.numberOfChannels !== 2 || buffer.duration > 8 || buffer.duration < .1)
            throw Error("Expected a short stereo segment");
        const step = Math.round(buffer.sampleRate / 50);
        const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
        const rows = [];
        for (let i = 0; i < buffer.length; i += step) {
            const end = Math.min(i + step, buffer.length);
            rows.push(channels.map(samples => {
                let total = 0, peak = 0;
                for (let j = i; j < end; j++) {
                    const size = Math.abs(samples[j]);
                    total += size;
                    if (size > peak) peak = size;
                }
                return [total / (end - i) * sineRMS, peak];
            }));
        }
        return {duration: buffer.duration, rows};
    }

    window["jav_hls-meter"] = function (player, session, timing, onLevel, onGap) {
        let decoder, idleTimer;
        let closed = false, last = 0, frame, current = false;
        function bufferEnd() {
            const ranges = player.buffered;
            return ranges.length ? ranges.end(ranges.length - 1) : 0;
        }

        const playhead = player.currentTime;
        const sameTimeline = !Number.isFinite(timing.time) || playhead >= timing.time - 1;
        let queue = sameTimeline ? (timing.queue || []).filter(item => item.end > playhead) : [];
        let anchor = sameTimeline ? timing.anchor : undefined;
        let latest = sameTimeline ? timing.latest : undefined;
        let pending = [];
        // Offsets between the segments' timestamps and the player's clock, newest last.
        let votes = sameTimeline ? timing.votes || [] : [];
        let newest, edge = bufferEnd(), edgeSince = performance.now();
        let lastTime = -1, advancedAt = 0, clock, heardUntil;
        let failedAt = 0;
        const meterGapGrace = 750;

        function receive(event) {
            const packet = event.data;
            if (closed || event.source !== navigator.serviceWorker.controller ||
                packet?.type !== "javdan-ts" || packet.session !== session ||
                !(packet.bytes instanceof ArrayBuffer) || packet.bytes.byteLength > 512000 ||
                !Number.isSafeInteger(packet.sequence) || packet.sequence < (latest?.sequence ?? 0) - 12 ||
                queue.some(item => item.sequence === packet.sequence) ||
                pending.some(item => item.sequence === packet.sequence) || pending.length >= 8) return;
            const item = {sequence: packet.sequence, received: performance.now()};
            pending.push(item);
            if (!newest || item.sequence > newest.sequence) newest = item;
            if (!frame) {
                clearTimeout(idleTimer);
                frame = requestAnimationFrame(sample);
            }
            try {
                decoder ??= new OfflineAudioContext(2, 1, 48000);
                const {audio, pts} = extractAAC(new Uint8Array(packet.bytes));
                decoder.decodeAudioData(audio)
                    .then(buffer => { if (!closed) Object.assign(item, envelope(buffer), {pts}); })
                    .catch(() => { item.invalid = true; });
            } catch { item.invalid = true; }
        }

        function secondsBetween(from, to) {
            let ticks = to - from;
            if (ticks < -ptsCycle / 2) ticks += ptsCycle;
            if (ticks > ptsCycle / 2) ticks -= ptsCycle;
            return ticks / ptsRate;
        }
        const startOf = (item, reference) => reference.start + secondsBetween(reference.pts, item.pts);

        // The end of the buffer is the end of the newest segment, but only once the player has
        // taken that segment in. Reading it too early puts the needles a whole segment away
        // from the music, so wait for a steady buffer and check again with every segment.
        function settle(now) {
            const end = bufferEnd();
            if (Math.abs(end - edge) > .02) {
                edge = end;
                edgeSince = now;
            }
            if (!newest?.rows || newest.voted || !Number.isFinite(end) || end <= 0 ||
                now - newest.received < 1200 || now - edgeSince < 700) return;
            newest.voted = true;
            votes = [...votes, {pts: newest.pts, start: end - newest.duration}].slice(-5);
            const support = vote => votes.filter(other =>
                Math.abs(startOf(vote, other) - vote.start) < .12).length;
            const best = votes.reduce((a, b) => support(b) >= support(a) ? b : a);
            if (anchor && (support(best) < 2 || Math.abs(startOf(best, anchor) - best.start) < .12)) return;
            anchor = best;
            for (const item of queue) {
                item.start = startOf(item, anchor);
                item.end = item.start + item.duration;
            }
            if (latest) latest.end = startOf(latest, anchor) + latest.duration;
        }

        function align(now) {
            pending = pending.filter(item => !item.invalid && now - item.received < 30000);
            settle(now);
            if (!pending.length || !anchor) return;

            pending.sort((a, b) => a.sequence - b.sequence);
            while (pending[0]?.rows) {
                const item = pending[0];
                const start = startOf(item, anchor);
                const isNew = latest && item.sequence > latest.sequence;
                const discontinuity = isNew && item.sequence === latest.sequence + 1 &&
                    Math.abs(start - latest.end) > .75;
                const outsideLiveWindow = isNew && (start < player.currentTime - 8 || start > player.currentTime + 60);
                if (discontinuity || outsideLiveWindow) {
                    // A new timestamp epoch requires a fresh buffer anchor. Never reuse old levels.
                    anchor = latest = undefined;
                    queue = [];
                    votes = [];
                    return;
                }
                item.start = start;
                item.end = start + item.duration;
                pending.shift();
                queue.push(item);
                if (!latest || item.sequence > latest.sequence)
                    latest = {sequence: item.sequence, pts: item.pts, duration: item.duration, end: item.end};
            }
        }

        // Everything heard since the previous frame, so that a slow frame rate loses no beat.
        function heard(from, to) {
            const totals = [[0, 0], [0, 0]];
            let count = 0;
            for (const item of queue) {
                if (item.end <= from || item.start > to) continue;
                const first = Math.max(0, Math.floor((from - item.start) * 50));
                const last = Math.min(item.rows.length - 1, Math.floor((to - item.start) * 50));
                for (let index = first; index <= last; index++) {
                    count++;
                    for (const channel of [0, 1]) {
                        const [average, peak] = item.rows[index][channel];
                        totals[channel][0] += average;
                        totals[channel][1] = Math.max(totals[channel][1], peak);
                    }
                }
            }
            return count ? totals.map(([total, peak]) => [total / count, peak]) : null;
        }

        function sample(now) {
            if (closed) return;
            if (!queue.length && !pending.length && !current) {
                frame = 0;
                idleTimer = setTimeout(() => onGap(true), 20000);
                return;
            }
            frame = requestAnimationFrame(sample);
            if (now - last < 16) return;
            const passed = now - last, elapsed = Math.min(passed, 100);
            last = now;
            align(now);
            const reported = player.currentTime;
            if (reported !== lastTime) {
                lastTime = reported;
                advancedAt = now;
            }
            // The player reports its position in uneven steps; run an even clock beside it.
            const running = !player.paused && !player.seeking && now - advancedAt < 300;
            const expected = clock + (running ? passed / 1000 * (player.playbackRate || 1) : 0);
            clock = Math.abs(reported - expected) < .3 ? expected + (reported - expected) * .1 : reported;
            const time = clock;
            const from = time - heardUntil > 0 && time - heardUntil < .15 ? heardUntil : time;
            heardUntil = time;
            if (queue.some(item => time >= item.end + 1 || item.start > time + 60))
                queue = queue.filter(item => time < item.end + 1 && item.start <= time + 60);
            const levels = heard(from, time);
            if (levels && now - advancedAt < 1000 && !player.paused && !player.seeking && player.readyState >= 2) {
                current = true;
                failedAt = 0;
                onLevel(levels, elapsed, now);
            } else {
                if (!failedAt) failedAt = now;
                // A brief gap between decoded segments can be shorter than a clock update.
                // Hold the last measured value while the next segment settles.
                if ((current && now - failedAt >= meterGapGrace) || now - failedAt > 20000) {
                    current = false;
                    onGap(now - failedAt > 20000);
                    failedAt = now;
                }
            }
        }

        navigator.serviceWorker.addEventListener("message", receive);
        frame = requestAnimationFrame(sample);
        return () => {
            closed = true;
            clearTimeout(idleTimer);
            cancelAnimationFrame(frame);
            navigator.serviceWorker.removeEventListener("message", receive);
            // Retain timestamps and levels only. A short lock can end inside a segment
            // the player downloaded earlier, before any new fetch is available to observe.
            const time = player.currentTime;
            Object.assign(timing, {
                anchor, latest, time, votes,
                queue: queue.filter(item => item.end > time && item.start <= time + 60)
            });
            pending = [];
            queue = [];
        };
    };
})();
