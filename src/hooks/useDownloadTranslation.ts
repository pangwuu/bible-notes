import { useState, useCallback } from 'react';
import { BibleTranslation } from '../types/user';
import { CANONICAL_BOOKS } from '../constants/bibleData';
import { fetchChapterFromFirestore } from '../services/firestoreBibleService';
import { buildBibleCacheKey } from '../services/bibleService';
import { getUsfmBookCode } from '../utils/usfmUtils';
import safeStorage from '../utils/safeStorage';

export interface DownloadProgress {
  currentBook: string;
  currentChapter: number;
  totalChapters: number;
  completedChapters: number;
  percent: number;
  status: 'idle' | 'downloading' | 'completed' | 'error';
  error?: string;
}

const TOTAL_BIBLE_CHAPTERS = 1189;

class StorageWriteError extends Error {}

/**
 * Hook to trigger and monitor full offline downloading of a Bible translation from Firestore into local safeStorage.
 */
export function useDownloadTranslation() {
  const [progress, setProgress] = useState<Record<string, DownloadProgress>>({});
  const [activeDownload, setActiveDownload] = useState<BibleTranslation | null>(null);

  const downloadTranslation = useCallback(
    async (translation: BibleTranslation) => {
      if (activeDownload) return; // Prevent concurrent downloads

      setActiveDownload(translation);
      let completed = 0;
      let saved = 0;

      setProgress((prev) => ({
        ...prev,
        [String(translation)]: {
          currentBook: CANONICAL_BOOKS[0].name,
          currentChapter: 1,
          totalChapters: TOTAL_BIBLE_CHAPTERS,
          completedChapters: 0,
          percent: 0,
          status: 'downloading',
        },
      }));

      try {
        for (const book of CANONICAL_BOOKS) {
          for (let ch = 1; ch <= book.chapters; ch++) {
            try {
              const verses = await fetchChapterFromFirestore(translation, book.name, ch);
              if (verses.length === 0) throw new Error('Chapter has no verses');
              const cacheKey = buildBibleCacheKey(translation, `${getUsfmBookCode(book.name)}.${ch}`);

              // Verses only: also storing the joined text would double the size
              // and overflow the ~5M character localStorage quota on web.
              const persisted = await safeStorage.setItem(
                cacheKey,
                JSON.stringify({ verses, source: 'firestore' })
              );
              if (!persisted) {
                throw new StorageWriteError(
                  `Device storage is full or unavailable: ${saved} of ${TOTAL_BIBLE_CHAPTERS} chapters saved. Clear the passage cache and try again.`
                );
              }
              saved++;
            } catch (err) {
              if (err instanceof StorageWriteError) throw err;
              console.warn(`[useDownloadTranslation] Skipping chapter ${book.name} ${ch}:`, err);
            }

            completed++;
            const pct = Math.round((completed / TOTAL_BIBLE_CHAPTERS) * 100);

            // Update progress state periodically or per chapter
            setProgress((prev) => ({
              ...prev,
              [String(translation)]: {
                currentBook: book.name,
                currentChapter: ch,
                totalChapters: TOTAL_BIBLE_CHAPTERS,
                completedChapters: completed,
                percent: pct,
                status: 'downloading',
              },
            }));
          }
        }

        if (saved < TOTAL_BIBLE_CHAPTERS) {
          throw new Error(
            `Download incomplete: ${saved} of ${TOTAL_BIBLE_CHAPTERS} chapters saved for offline use.`
          );
        }

        setProgress((prev) => ({
          ...prev,
          [String(translation)]: {
            currentBook: 'Completed',
            currentChapter: TOTAL_BIBLE_CHAPTERS,
            totalChapters: TOTAL_BIBLE_CHAPTERS,
            completedChapters: TOTAL_BIBLE_CHAPTERS,
            percent: 100,
            status: 'completed',
          },
        }));
      } catch (err: any) {
        setProgress((prev) => ({
          ...prev,
          [String(translation)]: {
            ...prev[String(translation)],
            status: 'error',
            error: err?.message || 'Failed to download translation',
          },
        }));
      } finally {
        setActiveDownload(null);
      }
    },
    [activeDownload]
  );

  return {
    downloadTranslation,
    progress,
    activeDownload,
    isDownloading: activeDownload !== null,
  };
}
