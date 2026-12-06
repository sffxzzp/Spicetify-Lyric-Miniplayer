// Locale normalisation for the three shipped languages.

export function resolveLanguage(raw) {
    const normalized = (raw || '').toLowerCase();
    if (normalized === 'zh-tw' || normalized.startsWith('zh-tw')) return 'zh-TW';
    if (normalized === 'zh-hant' || normalized.startsWith('zh-hant')) return 'zh-TW';
    if (normalized === 'zh-hk' || normalized.startsWith('zh-hk')) return 'zh-TW';
    if (normalized === 'zh-mo' || normalized.startsWith('zh-mo')) return 'zh-TW';
    if (normalized.startsWith('zh')) return 'zh';
    return 'en';
}
