export function isStandalonePwa() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator?.standalone === true
  );
}

export function getPlatformHint() {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/HarmonyOS|OpenHarmony/i.test(ua)) return 'harmony';
  return 'other';
}

export function syncThemeColor(isDark) {
  try {
    const meta = document.getElementById('meta-theme-color');
    if (meta) meta.setAttribute('content', isDark ? '#0B121C' : '#0A2E4D');
  } catch {
    // ignore
  }
}

export function exportJsonDownload(filename, content) {
  try {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return { ok: true, message: `已开始下载 ${filename}` };
  } catch (e) {
    return { ok: false, message: '导出失败：' + String(e?.message || e) };
  }
}
