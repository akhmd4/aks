// Read only the AAC packets already delivered to the native HLS player.
(() => {
    function extractAAC(bytes) {
        if (!bytes.length || bytes.length % 188) throw Error("Incomplete TS");
        const audio = new Uint8Array(bytes.length);
        let pid = -1, length = 0;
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
                start += 9 + bytes[start + 8];
            }
            if (id !== pid || start >= pos + 188) continue;
            audio.set(bytes.subarray(start, pos + 188), length);
            length += pos + 188 - start;
        }
        if (length < 7 || audio[0] !== 255 || (audio[1] & 246) !== 240) throw Error("Missing ADTS");
        return audio.buffer.slice(0, length);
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

    // Keep the numeric envelope across a synchronous move into or out of stereo zoom.
    let handoff;
    window["jav_hls-meter"] = function (player, session, onLevel, onGap) {
        let decoder, idleTimer;
        let closed = false, last = 0, frame, current = false;
        const ranges = player.buffered;
        const edge = ranges.length ? ranges.end(ranges.length - 1) : 0;
        let queue = handoff?.queue || [], pending = [];
        let lastEnd = Number.isFinite(edge) ? edge : 0;
        let lastSequence = handoff?.lastSequence ?? -1;
        let lastTime = -1, advancedAt = 0;
        handoff = null;
        let failedAt = 0;

        function receive(event) {
            const packet = event.data;
            if (closed || event.source !== navigator.serviceWorker.controller ||
                packet?.type !== "javdan-ts" || packet.session !== session ||
                !(packet.bytes instanceof ArrayBuffer) || packet.bytes.byteLength > 512000 ||
                !Number.isSafeInteger(packet.sequence) || packet.sequence <= lastSequence ||
                pending.some(item => item.sequence === packet.sequence) || pending.length >= 8) return;
            const item = {sequence: packet.sequence, received: performance.now()};
            pending.push(item);
            if (!frame) {
                clearTimeout(idleTimer);
                frame = requestAnimationFrame(sample);
            }
            try {
                decoder ??= new OfflineAudioContext(2, 1, 48000);
                decoder.decodeAudioData(extractAAC(new Uint8Array(packet.bytes)))
                    .then(buffer => { if (!closed) Object.assign(item, envelope(buffer)); })
                    .catch(() => { item.invalid = true; });
            } catch { item.invalid = true; }
        }

        function align(now) {
            if (!pending.length) return;
            pending = pending.filter(x => !x.invalid && now - x.received < 6000);
            if (!pending.length || pending.some(x => !x.rows || now - x.received < 180)) return;
            const ranges = player.buffered;
            if (!ranges.length) return;
            let end = ranges.end(ranges.length - 1);
            if (!Number.isFinite(end) || end <= lastEnd + .05) return;
            pending.sort((a, b) => b.sequence - a.sequence);
            const newest = pending[0].sequence;
            // Anchor to the player's buffer, never to the wall clock or the live edge.
            for (let i = 0; i < pending.length; i++) {
                const item = pending[i];
                if (item.sequence !== newest - i) break;
                item.end = end;
                item.start = end - item.duration;
                if (item.start < lastEnd - .15 && lastEnd) break;
                queue.push(item);
                end = item.start;
            }
            if (queue.includes(pending[0])) {
                lastEnd = pending[0].end;
                lastSequence = newest;
                pending = [];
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
            if (row && now - advancedAt < 300 && !player.paused && !player.seeking && player.readyState >= 3) {
                current = true;
                failedAt = 0;
                onLevel(row, elapsed, now);
            } else {
                if (!failedAt) failedAt = now;
                if (current || now - failedAt > 20000) {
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
            if (!document.hidden && !player.paused && queue.length) {
                handoff = {queue, lastSequence};
                setTimeout(() => { handoff = null; }, 0);
            }
            pending = [];
            queue = [];
        };
    };
})();
