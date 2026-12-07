// LRC parsing and bilingual merging. Pure: no DOM, Spicetify or network.

export function parseLrcLines(lrcText) {
    if (!lrcText || typeof lrcText !== 'string') return null;

    const lines = [];
    let hasTime = false;
    const timeTag = /\[(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
    const metaTag = /^\s*\[(ti|ar|al|by|offset):/i;
    // LRC.cx and similar sources emit structural tags such as [Verse] /
    // [Chorus] on their own lines; those are not lyric text.
    const sectionTag = /^\s*\[(?:verse|chorus|bridge|intro|outro|pre-chorus|post-chorus|hook|refrain|interlude|instrumental|spoken|reprise)\b[^\]]*\]\s*$/i;

    for (const rawLine of lrcText.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        if (metaTag.test(line) || sectionTag.test(line)) continue;

        const matches = [...line.matchAll(timeTag)];
        const text = line.replace(timeTag, '').trim();

        if (matches.length === 0) {
            if (text) lines.push({ startTime: 0, text });
            continue;
        }

        hasTime = true;
        for (const match of matches) {
            const hour = match[1] ? parseInt(match[1], 10) : 0;
            const min = parseInt(match[2], 10);
            const sec = parseInt(match[3], 10);
            const frac = match[4] || '0';
            let ms = 0;
            if (frac.length === 1) ms = parseInt(frac, 10) * 100;
            else if (frac.length === 2) ms = parseInt(frac, 10) * 10;
            else ms = parseInt(frac.slice(0, 3), 10);

            const startTime = (hour * 3600 + min * 60 + sec) * 1000 + ms;
            lines.push({ startTime, text });
        }
    }

    const filtered = lines.filter(line => line.text && line.text.trim());
    if (!filtered.length) return null;

    if (hasTime) {
        filtered.sort((a, b) => a.startTime - b.startTime);
    }

    return { lines: filtered, hasTime };
}

export function parseLrcToLyrics(lrcText) {
    const parsed = parseLrcLines(lrcText);
    if (!parsed?.lines?.length) return null;
    return {
        synced: parsed.hasTime,
        lines: parsed.lines
    };
}

// Placeholder "translations" such as "//" or "…" should not be rendered.
export function hasTranslationText(text) {
    return typeof text === 'string' && /[\p{L}\p{N}]/u.test(text);
}

function normalizeLyricText(text) {
    return String(text || '')
        .normalize('NFKC')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '');
}

// Whether a candidate describes the same lyrics as the official copy: used
// before a provider's bilingual version is allowed to replace them, so a search
// hit for a different recording cannot take the screen over.
export function lyricsShareText(baseLyrics, candidate, minimumShare = 0.5) {
    const baseKeys = new Set(
        (baseLyrics?.lines || []).map(line => normalizeLyricText(line?.text)).filter(Boolean)
    );
    const candidateKeys = (candidate?.lines || []).map(line => normalizeLyricText(line?.text)).filter(Boolean);

    if (!baseKeys.size || !candidateKeys.length) return false;
    const shared = candidateKeys.filter(key => baseKeys.has(key)).length;
    return shared / candidateKeys.length >= minimumShare;
}

export function mergeBilingualLyrics(baseLyrics, translationLyrics, toleranceMs = 500) {
    if (!baseLyrics?.lines?.length || !translationLyrics?.lines?.length) return baseLyrics;
    if (!translationLyrics.synced) return baseLyrics;

    const merged = [];
    const baseLines = baseLyrics.lines.slice().sort((a, b) => a.startTime - b.startTime);
    const transLines = translationLyrics.lines.slice().sort((a, b) => a.startTime - b.startTime);

    let tIndex = 0;
    for (const line of baseLines) {
        while (tIndex < transLines.length && transLines[tIndex].startTime < line.startTime - toleranceMs) {
            tIndex += 1;
        }

        let translation = '';
        if (tIndex < transLines.length) {
            const candidate = transLines[tIndex];
            if (Math.abs(candidate.startTime - line.startTime) <= toleranceMs) {
                translation = candidate.text;
                tIndex += 1;
            }
        }

        if (hasTranslationText(translation) && translation.trim() !== (line.text || '').trim()) {
            merged.push({ ...line, translation });
        } else {
            merged.push(line);
        }
    }

    return { ...baseLyrics, lines: merged };
}
