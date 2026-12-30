import type { LyricLine, LyricWord } from '../types';

function parseTimestamp(ts: string): number {
  const clean = ts.trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return Number(clean) || 0;
}

export function parseLrc(raw: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const timeTagRegex = /\[(\d{1,2}:\d{2}(?:\.\d{1,3})?)\]/g;

  for (const rawLine of raw.split(/\r?\n/)) {
    const matches = [...rawLine.matchAll(timeTagRegex)];
    if (matches.length === 0) continue;

    const text = rawLine.replace(timeTagRegex, '').trim();
    if (!text) continue;

    for (const m of matches) {
      lines.push({
        id: `${m[1]}-${lines.length}`,
        time: parseTimestamp(m[1]),
        text,
      });
    }
  }

  lines.sort((a, b) => a.time - b.time);
  for (let i = 0; i < lines.length - 1; i++) {
    lines[i].endTime = lines[i + 1].time;
  }
  return lines;
}

export function parseVtt(raw: string): LyricLine[] {
  const blocks = raw.replace(/\r/g, '').split(/\n\n+/);
  const lines: LyricLine[] = [];
  const wordRegex = /<(\d{2}:\d{2}:\d{2}\.\d{3})><c>(.*?)<\/c>/g;

  for (const block of blocks) {
    const blockLines = block.split('\n').filter((l) => l.trim().length > 0);
    const timeLineIdx = blockLines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;

    const [startStr, endStr] = blockLines[timeLineIdx].split('-->').map((s) => s.trim().split(' ')[0]);
    const startTime = parseTimestamp(startStr);
    const endTime = parseTimestamp(endStr);

    // Skip 10ms rolling transition cues from YouTube auto-captions
    if (endTime - startTime < 0.08) continue;

    const payloadLines = blockLines.slice(timeLineIdx + 1);
    // Prefer the line with <c> tags if present (YouTube puts previous line above)
    const taggedLine = payloadLines.find((l) => l.includes('<c>')) || payloadLines[payloadLines.length - 1] || '';

    const words: LyricWord[] = [];
    if (taggedLine.includes('<c>')) {
      const firstWord = taggedLine.split('<')[0].trim();
      if (firstWord) {
        words.push({ time: startTime, text: firstWord });
      }
      for (const m of taggedLine.matchAll(wordRegex)) {
        const w = m[2].trim();
        if (w) words.push({ time: parseTimestamp(m[1]), text: w });
      }
    }

    const cleanText = taggedLine
      .replace(/<\d{2}:\d{2}:\d{2}\.\d{3}>/g, '')
      .replace(/<\/?c>/g, '')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (!cleanText) continue;
    // Deduplicate identical consecutive lines
    if (lines.length > 0 && lines[lines.length - 1].text === cleanText) continue;

    lines.push({
      id: `vtt-${lines.length}`,
      time: startTime,
      endTime,
      text: cleanText,
      words: words.length > 0 ? words : undefined,
    });
  }

  return lines;
}

export function parseSrt(raw: string): LyricLine[] {
  const blocks = raw.replace(/\r/g, '').split(/\n\n+/);
  const lines: LyricLine[] = [];

  for (const block of blocks) {
    const blockLines = block.split('\n').filter((l) => l.trim().length > 0);
    const timeLineIdx = blockLines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;

    const [startStr, endStr] = blockLines[timeLineIdx].split('-->').map((s) => s.trim());
    const text = blockLines
      .slice(timeLineIdx + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (!text) continue;
    lines.push({
      id: `srt-${lines.length}`,
      time: parseTimestamp(startStr),
      endTime: parseTimestamp(endStr),
      text,
    });
  }

  return lines;
}

export function parseLyrics(raw?: string, format?: string): { lines: LyricLine[]; isSynced: boolean } {
  if (!raw || !raw.trim()) {
    return { lines: [], isSynced: false };
  }

  if (format === 'lrc' || /\[\d{1,2}:\d{2}/.test(raw)) {
    const lines = parseLrc(raw);
    if (lines.length > 0) return { lines, isSynced: true };
  }

  if (format === 'vtt' || raw.startsWith('WEBVTT')) {
    const lines = parseVtt(raw);
    if (lines.length > 0) return { lines, isSynced: true };
  }

  if (format === 'srt' || raw.includes('-->')) {
    const lines = parseSrt(raw);
    if (lines.length > 0) return { lines, isSynced: true };
  }

  const plainLines: LyricLine[] = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((text, idx) => ({
      id: `plain-${idx}`,
      time: 0,
      text,
    }));

  return { lines: plainLines, isSynced: false };
}
