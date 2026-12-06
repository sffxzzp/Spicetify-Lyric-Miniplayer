// Ranking of lyric candidates returned by the third-party providers.

// A provider that answers with only a couple of lines matched the wrong
// recording. Such candidates are dropped as long as a plausible one exists.
export const MIN_CANDIDATE_LINES = 4;

export function scoreLyrics(lyrics) {
    if (!lyrics?.lines?.length) return -1;
    const syncedBonus = lyrics.synced ? 1000 : 0;
    const total = lyrics.lines.length;
    const translated = lyrics.lines.reduce((count, line) => count + (line.translation ? 1 : 0), 0);
    // Translations are worth more the more of the song they cover, so a stray
    // translated chorus line cannot outrank a fully bilingual copy.
    const translationScore = Math.round(500 * (translated / total));
    return syncedBonus + translationScore + Math.min(total, 300);
}

export function pickBestLyrics(candidates) {
    const plausible = candidates.filter(candidate => candidate?.lines?.length >= MIN_CANDIDATE_LINES);
    // Every provider matched poorly; fall back to whatever arrived.
    const pool = plausible.length ? plausible : candidates;

    let best = null;
    let bestScore = 0;
    for (const candidate of pool) {
        const score = scoreLyrics(candidate);
        if (score > bestScore) {
            bestScore = score;
            best = candidate;
        }
    }
    return best;
}
