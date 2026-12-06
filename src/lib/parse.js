// Mapping of provider JSON payloads onto the internal lyrics shape.

export function mapMoreLyricsResult(data) {
    if (!data || !Array.isArray(data.lines)) return null;

    const lines = data.lines
        .map(line => ({
            startTime: parseInt(line.startTimeMs || 0, 10) || 0,
            text: line.words || ''
        }))
        .filter(line => line.text && line.text.trim());

    if (!lines.length) return null;

    return {
        synced: data.isSynced === true,
        lines
    };
}

export function extractQq1Lyrics(data) {
    if (!data) return null;
    const content = data.conteng || data.content || '';
    if (typeof content === 'string' && content.trim()) return content;
    if (typeof data.base64 === 'string' && data.base64.trim()) {
        try {
            return atob(data.base64.trim());
        } catch (e) {
            return null;
        }
    }
    return null;
}
