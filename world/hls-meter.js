// Read only the AAC packets already delivered to the native HLS player.
(() => {
    const ptsCycle = 2 ** 33;
    const ptsRate = 90000;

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

    // Store only per-channel RMS and peak for each 20 ms of playback.
    function envelope(buffer) {
        if (buffer.numberOfChannels !== 2 || buffer.duration > 8 || buffer.duration < .1)
            throw Error("Expected a short stereo segment");
        const step = Math.round(buffer.sampleRate / 50);
        const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
        const rows = [];
        for (let i = 0; i < buffer.length; i += step) {
            const end = Math.min(i + step, buffer.length);
            rows.push(channels.map(samples => {
                let power = 0, peak = 0;
                for (let j = i; j < end; j++) {
                    power += samples[j] ** 2;
                    peak = Math.max(peak, Math.abs(samples[j]));
                }
                return [Math.sqrt(power / (end - i)), peak];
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
        let pending = [], initialEdge = bufferEnd();
        let lastTime = -1, advancedAt = 0;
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

        function timelineStart(item) {
            let ticks = item.pts - anchor.pts;
            if (ticks < -ptsCycle / 2) ticks += ptsCycle;
            if (ticks > ptsCycle / 2) ticks -= ptsCycle;
            return anchor.start + ticks / ptsRate;
        }

        function align(now) {
            pending = pending.filter(item => !item.invalid && now - item.received < 6000);
            if (!pending.length) return;

            if (!anchor) {
                // Establish the relation between HLS timestamps and the element's clock once.
                // Further segments carry their own timestamps, even when Safari delays progress.
                if (pending.some(item => !item.rows || now - item.received < 180)) return;
                const end = bufferEnd();
                if (!Number.isFinite(end) || end <= initialEdge + .05) return;
                const newest = pending.reduce((a, b) => a.sequence > b.sequence ? a : b);
                const span = end - initialEdge;
                const duration = pending.reduce((sum, item) => sum + item.duration, 0);
                if (span + .14 < duration) return;
                anchor = {pts: newest.pts, start: end - newest.duration};
            }

            pending.sort((a, b) => a.sequence - b.sequence);
            while (pending[0]?.rows) {
                const item = pending[0];
                const start = timelineStart(item);
                const isNew = latest && item.sequence > latest.sequence;
                const discontinuity = isNew && item.sequence === latest.sequence + 1 &&
                    Math.abs(start - latest.end) > .75;
                const outsideLiveWindow = isNew && (start < player.currentTime - 8 || start > player.currentTime + 60);
                if (discontinuity || outsideLiveWindow) {
                    // A new timestamp epoch requires a fresh buffer anchor. Never reuse old levels.
                    anchor = latest = undefined;
                    queue = [];
                    initialEdge = Math.max(0, bufferEnd() - item.duration);
                    return;
                }
                item.start = start;
                item.end = start + item.duration;
                pending.shift();
                queue.push(item);
                if (!latest || item.sequence > latest.sequence)
                    latest = {sequence: item.sequence, end: item.end};
            }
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
            const elapsed = Math.min(now - last, 50);
            last = now;
            align(now);
            const time = player.currentTime;
            if (time !== lastTime) {
                lastTime = time;
                advancedAt = now;
            }
            if (queue.some(item => time >= item.end || item.start > time + 60))
                queue = queue.filter(item => time < item.end && item.start <= time + 60);
            const item = queue.find(x => time >= x.start && time < x.end);
            const row = item?.rows[Math.floor((time - item.start) * 50)];
            if (row && now - advancedAt < 1000 && !player.paused && !player.seeking && player.readyState >= 2) {
                current = true;
                failedAt = 0;
                onLevel(row, elapsed, now);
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
                anchor, latest, time,
                queue: queue.filter(item => item.end > time && item.start <= time + 60)
            });
            pending = [];
            queue = [];
        };
    };
})();
