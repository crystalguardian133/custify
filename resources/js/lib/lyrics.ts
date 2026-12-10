export type LyricLine = { timeMs: number; text: string };

export type ParsedLyrics = {
    lines: LyricLine[];
    offsetMs: number;
};

const TIMESTAMP_RE = /\[(\d{2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
const META_RE = /^\[(ar|ti|al|by|offset):([^\]]*)\]$/i;

export function parseLrc(input: string): ParsedLyrics {
    const lines: LyricLine[] = [];
    let offsetMs = 0;

    for (const rawLine of input.replace(/\r\n?/g, '\n').split('\n')) {
        const line = rawLine.trimEnd();
        if (!line.trim()) continue;

        const meta = line.trim().match(META_RE);
        if (meta) {
            if (meta[1].toLowerCase() === 'offset') {
                const parsed = Number(meta[2].trim());
                if (Number.isFinite(parsed)) offsetMs = parsed;
            }
            continue;
        }

        const stamps: number[] = [];
        TIMESTAMP_RE.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = TIMESTAMP_RE.exec(line)) !== null) {
            const minutes = Number(match[1]);
            const seconds = Number(match[2]);
            const fracRaw = match[3] ?? '0';
            const fracMs = Number(fracRaw.padEnd(3, '0').slice(0, 3));
            if ([minutes, seconds, fracMs].every(Number.isFinite)) {
                stamps.push((minutes * 60 + seconds) * 1000 + fracMs);
            }
        }

        if (stamps.length === 0) {
            // ignore non-timestamp non-metadata lines
            continue;
        }

        const text = line.replace(TIMESTAMP_RE, '').trim();
        for (const stamp of stamps) {
            lines.push({ timeMs: stamp, text });
        }
    }

    lines.sort((a, b) => a.timeMs - b.timeMs || a.text.localeCompare(b.text));
    return { lines, offsetMs };
}

export function activeLyricIndex(lines: LyricLine[], positionMs: number, offsetMs = 0): number {
    const target = positionMs - offsetMs;
    let lo = 0;
    let hi = lines.length - 1;
    let ans = -1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const t = lines[mid]?.timeMs ?? 0;
        if (t <= target) {
            ans = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    return ans;
}
