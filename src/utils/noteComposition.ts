import { colors } from '../constants/theme';
import { getSectionColor } from '../constants/templates';
import { Note } from '../types/note';
import { stripVerseTags } from './verseLinkUtils';

export const DEFAULT_MAX_SPINE_SEGMENTS = 4;
export const DEFAULT_MIN_SEGMENT_RATIO = 0.14;
export const VERSE_ONLY_FALLBACK_WEIGHT = 20;

export interface CompositionSegment {
  id: string;
  title: string;
  color: string;
  length: number;
  ratio: number;
  isOverflow?: boolean;
}

export interface CompositionOptions {
  maxSegments?: number;
  minSegmentRatio?: number;
  overflowMode?: 'other-segment' | 'top-n';
}

interface RawCompositionEntry {
  id: string;
  title: string;
  color: string;
  length: number;
  originalIndex: number;
  isOverflow?: boolean;
}

/**
 * Cleans markdown headers, Swedish emojis, and verse reference tags from raw reflection text
 * so only the user's written reflection remains. Inline formatting (bold, italic, list and
 * quote markers, backslash escapes) is reduced to its plain text for card previews.
 */
export function cleanNoteSnippet(raw: string): string {
  if (!raw) return '';
  return stripVerseTags(raw)
    .replace(/&(?:amp;)?nbsp;/g, ' ')
    .replace(
      /###?\s*(?:[💡❓🏹\p{Emoji}]\s*)?(?:Key Idea(?:\(s\))?|Question(?:\(s\))?|Application(?:\(s\))?)/giu,
      ''
    )
    .replace(/^#{1,6}\s+.*$/gm, '')
    .replace(/[💡❓🏹]/gu, '')
    .replace(/^\s*(?:>\s?)+/gm, '')
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '')
    .replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, '$2')
    .replace(/(^|[^\\*\w])([*_])(?=\S)([^*_\n]*?\S)\2(?![\w*])/g, '$1$3')
    .replace(/\\([\\`*_[\]{}()#+\-.!>~|])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasVerseOnlyContent(rawContent?: string, cleaned?: string, verseReferences?: unknown[]): boolean {
  if (verseReferences && verseReferences.length > 0) {
    return true;
  }
  if (!rawContent || !rawContent.trim() || cleaned) {
    return false;
  }
  return stripVerseTags(rawContent) !== rawContent;
}

function applyMinimumRatioFloor(
  entries: RawCompositionEntry[],
  minSegmentRatio: number
): CompositionSegment[] {
  const count = entries.length;
  if (count === 0) return [];
  if (count === 1) {
    const only = entries[0];
    return [
      {
        id: only.id,
        title: only.title,
        color: only.color,
        length: only.length,
        ratio: 1,
        ...(only.isOverflow ? { isOverflow: true } : {}),
      },
    ];
  }

  const effectiveMin = Math.max(0, Math.min(minSegmentRatio, 1 / count));
  const ratios = new Array<number>(count).fill(0);
  const clamped = new Array<boolean>(count).fill(false);
  let remainingRatio = 1;

  while (true) {
    let unclampedWeight = 0;
    for (let i = 0; i < count; i++) {
      if (!clamped[i]) {
        unclampedWeight += entries[i].length;
      }
    }

    if (unclampedWeight <= 0) {
      const unclampedCount = clamped.filter((c) => !c).length;
      if (unclampedCount > 0) {
        const evenShare = remainingRatio / unclampedCount;
        for (let i = 0; i < count; i++) {
          if (!clamped[i]) ratios[i] = evenShare;
        }
      }
      break;
    }

    let newlyClamped = false;
    for (let i = 0; i < count; i++) {
      if (clamped[i]) continue;
      const proportional = (entries[i].length / unclampedWeight) * remainingRatio;
      if (proportional < effectiveMin) {
        ratios[i] = effectiveMin;
        clamped[i] = true;
        remainingRatio -= effectiveMin;
        newlyClamped = true;
      }
    }

    if (!newlyClamped) {
      for (let i = 0; i < count; i++) {
        if (!clamped[i]) {
          ratios[i] = (entries[i].length / unclampedWeight) * remainingRatio;
        }
      }
      break;
    }
  }

  return entries.map((entry, idx) => ({
    id: entry.id,
    title: entry.title,
    color: entry.color,
    length: entry.length,
    ratio: ratios[idx],
    ...(entry.isOverflow ? { isOverflow: true } : {}),
  }));
}

/**
 * Computes proportional spine segments from a note's non-empty sections.
 * Returns [] when the note has no written reflection.
 */
export function computeNoteComposition(
  note: Note,
  options?: CompositionOptions
): CompositionSegment[] {
  const entries: RawCompositionEntry[] = [];

  if (note.sections && note.sections.length > 0) {
    note.sections.forEach((sec, idx) => {
      const cleaned = cleanNoteSnippet(sec.content || '');
      const length =
        cleaned.length > 0
          ? cleaned.length
          : hasVerseOnlyContent(sec.content, cleaned, sec.verseReferences)
          ? VERSE_ONLY_FALLBACK_WEIGHT
          : 0;

      if (length > 0) {
        entries.push({
          id: sec.id || `sec_${idx}`,
          title: sec.title || 'Section',
          color: getSectionColor(sec.id, sec.color),
          length,
          originalIndex: idx,
        });
      }
    });
  } else {
    const legacySwedishFields = [
      { id: 'light', title: 'Key Idea', color: colors.accent.keyIdea, raw: note.lightContent },
      { id: 'question', title: 'Question', color: colors.accent.question, raw: note.questionContent },
      { id: 'arrow', title: 'Application', color: colors.accent.application, raw: note.arrowContent },
    ];

    legacySwedishFields.forEach((field, idx) => {
      const cleaned = cleanNoteSnippet(field.raw || '');
      const length =
        cleaned.length > 0
          ? cleaned.length
          : hasVerseOnlyContent(field.raw, cleaned)
          ? VERSE_ONLY_FALLBACK_WEIGHT
          : 0;

      if (length > 0) {
        entries.push({
          id: field.id,
          title: field.title,
          color: field.color,
          length,
          originalIndex: idx,
        });
      }
    });

    if (entries.length === 0 && note.content) {
      const cleaned = cleanNoteSnippet(note.content);
      const length =
        cleaned.length > 0
          ? cleaned.length
          : hasVerseOnlyContent(note.content, cleaned)
          ? VERSE_ONLY_FALLBACK_WEIGHT
          : 0;

      if (length > 0) {
        entries.push({
          id: 'content',
          title: 'Notes',
          color: colors.accent.keyIdea,
          length,
          originalIndex: 0,
        });
      }
    }
  }

  if (entries.length === 0) {
    return [];
  }

  const maxSegments = Math.max(1, options?.maxSegments ?? DEFAULT_MAX_SPINE_SEGMENTS);
  const overflowMode = options?.overflowMode ?? 'other-segment';
  const minSegmentRatio = options?.minSegmentRatio ?? DEFAULT_MIN_SEGMENT_RATIO;

  let capped = entries;
  if (entries.length > maxSegments) {
    const byWeight = [...entries].sort((a, b) => {
      if (b.length !== a.length) return b.length - a.length;
      return a.originalIndex - b.originalIndex;
    });

    if (overflowMode === 'other-segment' && maxSegments >= 2) {
      const kept = byWeight
        .slice(0, maxSegments - 1)
        .sort((a, b) => a.originalIndex - b.originalIndex);
      const restLength = byWeight
        .slice(maxSegments - 1)
        .reduce((sum, item) => sum + item.length, 0);

      capped = [
        ...kept,
        {
          id: 'other',
          title: 'Other sections',
          color: colors.text.disabled,
          length: restLength,
          originalIndex: Infinity,
          isOverflow: true,
        },
      ];
    } else {
      capped = byWeight
        .slice(0, maxSegments)
        .sort((a, b) => a.originalIndex - b.originalIndex);
    }
  }

  return applyMinimumRatioFloor(capped, minSegmentRatio);
}

/**
 * Formats composition segments into a concise screen-reader summary.
 */
export function formatCompositionAccessibilitySummary(
  segments: CompositionSegment[]
): string {
  if (!segments || segments.length === 0) return '';
  return `Sections: ${segments.map((s) => s.title).join(', ')}`;
}
