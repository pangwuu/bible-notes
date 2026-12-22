/**
 * Notes Directory Browser Screen
 * Combines Refined SHELVD clothbound bookshelves (with 5 arrangement modes + Shelf/List toggle)
 * and Option A's Bookshelf Drill-down & Tablet/Desktop Master-Detail layout.
 * Governed strictly by DESIGN.md.
 */

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  FlatList,
  Pressable,
  RefreshControl,
  TextInput,
  useWindowDimensions,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, typography, layout } from '../../src/constants/theme';
import * as notesService from '../../src/services/notesService';
import { Note, formatPassageDisplay } from '../../src/types/note';
import { useAuth } from '../../src/context/AuthContext';
import NoteCard from '../../src/components/NoteCard';
import EmptyState from '../../src/components/EmptyState';
import AddNoteFAB from '../../src/components/AddNoteFAB';
import { NoteDraft, listNewNoteDrafts, clearDraft } from '../../src/services/noteDraftStore';
import { onNotesChanged } from '../../src/state/noteTrash';
import { useNotesBrowserPreferences } from '../../src/hooks/useNotesBrowserPreferences';
import {
  NotesView,
  SETTINGS_BY_VIEW,
  VisibilityFilter,
  buildBookShelves,
  filterAndSortNotes,
  getNoteChapters,
  getTagCounts,
  getNextSortMode,
  getSortLabel,
} from '../../src/utils/notesLibrary';
import BookshelfView from '../../src/components/notes/BookshelfView';
import BookIndexList from '../../src/components/notes/BookIndexList';
import BookDrillDownPane from '../../src/components/notes/BookDrillDownPane';
import NotesFilterSheet from '../../src/components/notes/NotesFilterSheet';
import ActiveFilterChips from '../../src/components/notes/ActiveFilterChips';

type MobileTab = 'books' | 'all' | 'tags';

export default function NotesBrowserScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const {
    booksDisplayMode,
    setBooksDisplayMode,
    shelfArrangement,
    setShelfArrangement,
    sortBy,
    setSortBy,
    spineTextDirection,
    setSpineTextDirection,
  } = useNotesBrowserPreferences();

  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<boolean>(false);
  const [drafts, setDrafts] = useState<NoteDraft[]>([]);

  const [activeTab, setActiveTab] = useState<MobileTab>('books');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedVisibility, setSelectedVisibility] = useState<VisibilityFilter>('all');

  const [selectedBook, setSelectedBook] = useState<string | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);
  const [filterSheetVisible, setFilterSheetVisible] = useState<boolean>(false);

  const loadNotes = useCallback(async () => {
    if (!user?.uid) return;
    listNewNoteDrafts(user.uid)
      .then((found) =>
        setDrafts((prev) =>
          prev.length === found.length &&
          prev.every((d, i) => d.key === found[i].key && d.savedAt === found[i].savedAt)
            ? prev
            : found
        )
      )
      .catch(() => {});
    try {
      const data = await notesService.getUserNotes(user.uid);
      setNotes(data);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.uid]);

  useFocusEffect(
    useCallback(() => {
      loadNotes();
    }, [loadNotes])
  );

  useEffect(() => onNotesChanged(() => loadNotes()), [loadNotes]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadNotes();
  }, [loadNotes]);

  const filters = useMemo(
    () => ({
      searchQuery,
      tag: selectedTag,
      visibility: selectedVisibility,
      sortBy,
    }),
    [searchQuery, selectedTag, selectedVisibility, sortBy]
  );

  const filteredNotes = useMemo(
    () => filterAndSortNotes(notes, filters),
    [notes, filters]
  );

  const recentNotes = useMemo(
    () =>
      filterAndSortNotes(notes, {
        searchQuery: '',
        tag: null,
        visibility: 'all',
        sortBy: 'recent',
      }).slice(0, 4),
    [notes]
  );

  const shelves = useMemo(
    () => buildBookShelves(filteredNotes, shelfArrangement),
    [filteredNotes, shelfArrangement]
  );

  const tagCounts = useMemo(() => getTagCounts(notes), [notes]);

  const activeFilterCount =
    (selectedTag ? 1 : 0) +
    (selectedVisibility !== 'all' ? 1 : 0);

  const isSearching = searchQuery.trim().length > 0;

  // Must follow the same precedence as renderMobileLayout: search, drill-down, then tab.
  const { view, viewLabel } = ((): { view: NotesView; viewLabel: string } => {
    const isShelf = booksDisplayMode === 'shelf';
    if (isWide) {
      return {
        view: isShelf ? 'splitShelf' : 'splitBookList',
        viewLabel: 'your books and notes',
      };
    }
    if (isSearching) return { view: 'noteList', viewLabel: 'search results' };
    if (selectedBook) return { view: 'noteList', viewLabel: selectedBook };
    if (activeTab === 'all') return { view: 'noteList', viewLabel: 'all notes' };
    if (activeTab === 'tags') return { view: 'tagDirectory', viewLabel: 'tags' };
    return isShelf
      ? { view: 'shelf', viewLabel: 'your bookshelf' }
      : { view: 'bookList', viewLabel: 'your book list' };
  })();

  // Inside a book on mobile, a tag the book doesn't use would empty it and close the drill-down.
  const sheetTagCounts = useMemo(
    () =>
      !isWide && !isSearching && selectedBook
        ? getTagCounts(
            filterAndSortNotes(
              notes,
              { searchQuery: '', tag: null, visibility: 'all', sortBy: 'recent' },
              { book: selectedBook }
            )
          )
        : tagCounts,
    [notes, tagCounts, isWide, isSearching, selectedBook]
  );

  // Keep desktop selection aligned if books change or filters narrow the list
  useEffect(() => {
    if (!selectedBook) return;
    const stillPresent = shelves.some((s) => s.books.some((b) => b.book === selectedBook));
    if (!stillPresent) {
      setSelectedBook(null);
      setSelectedChapter(null);
    }
  }, [shelves, selectedBook]);

  const bookScopedNotesAllChapters = useMemo(() => {
    if (!selectedBook) return [];
    return filterAndSortNotes(notes, filters, { book: selectedBook });
  }, [notes, filters, selectedBook]);

  const bookChapters = useMemo(() => {
    if (!selectedBook) return [];
    const set = new Set<number>();
    for (const n of bookScopedNotesAllChapters) {
      for (const ch of getNoteChapters(n, selectedBook)) {
        set.add(ch);
      }
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [bookScopedNotesAllChapters, selectedBook]);

  const bookDrillDownNotes = useMemo(() => {
    if (!selectedBook) return [];
    return filterAndSortNotes(notes, filters, {
      book: selectedBook,
      chapter: selectedChapter,
    });
  }, [notes, filters, selectedBook, selectedChapter]);

  const handleSelectBook = useCallback((book: string) => {
    setSelectedBook(book);
    setSelectedChapter(null);
  }, []);

  const handleResetSheetFilters = useCallback(() => {
    setSelectedTag(null);
    setSelectedVisibility('all');
  }, []);

  const handleClearFilters = useCallback(() => {
    setSearchQuery('');
    handleResetSheetFilters();
  }, [handleResetSheetFilters]);

  const handleOpenNote = useCallback(
    (id: string) => {
      router.push({ pathname: '/note/[id]', params: { id } });
    },
    [router]
  );

  const handleNewNote = useCallback(
    (_book?: string) => {
      router.push('/note/edit');
    },
    [router]
  );

  const renderStatusAndDrafts = () => (
    <>
      {loadError ? (
        <View style={styles.errorRow} accessibilityLiveRegion="polite">
          <Ionicons name="cloud-offline-outline" size={16} color={colors.text.secondary} />
          <Text style={styles.errorText}>
            Couldn't refresh your notes. Pull down to try again.
          </Text>
        </View>
      ) : null}

      {drafts.map((draft) => (
        <View key={draft.key} style={styles.draftCard}>
          <Ionicons name="create-outline" size={18} color={colors.accent.keyIdea} />
          <View style={styles.draftTextCol}>
            <Text style={styles.draftTitle}>Unfinished note</Text>
            <Text style={styles.draftMeta} numberOfLines={1}>
              {draft.payload.title.trim() ||
                (draft.payload.passage
                  ? formatPassageDisplay(draft.payload.passage)
                  : 'No passage yet')}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              clearDraft(draft.key);
              setDrafts((prev) => prev.filter((d) => d.key !== draft.key));
            }}
            style={styles.draftButton}
            accessibilityRole="button"
            accessibilityLabel="Discard unfinished note"
          >
            <Text style={[styles.draftButtonText, styles.draftButtonMuted]}>Discard</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push({ pathname: '/note/edit', params: { draft: draft.key } })}
            style={styles.draftButton}
            accessibilityRole="button"
            accessibilityLabel="Resume unfinished note"
          >
            <Text style={styles.draftButtonText}>Resume</Text>
          </Pressable>
        </View>
      ))}
    </>
  );

  const renderSkeletons = () => (
    <View
      style={styles.skeletonContainer}
      accessibilityLabel="Loading notes"
      accessibilityRole="progressbar"
    >
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={styles.skeletonCard}>
          <View style={[styles.skeletonLine, styles.skeletonTitle]} />
          <View style={styles.skeletonLine} />
          <View style={[styles.skeletonLine, styles.skeletonShort]} />
        </View>
      ))}
    </View>
  );

  const renderEmpty = () =>
    notes.length > 0 ? (
      <EmptyState
        icon="search-outline"
        title="No matching notes"
        subtitle="No notes match your search or active filters."
        actionLabel="Clear filters"
        onAction={handleClearFilters}
      />
    ) : (
      <EmptyState
        icon="book-outline"
        title="No notes found"
        subtitle="Tap the button below to capture your first study note."
        actionLabel="Create note"
        onAction={() => handleNewNote()}
      />
    );

  const renderTopSearchBar = () => (
    <View style={styles.topChrome}>
      <View style={styles.searchFilterRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={17} color={colors.text.secondary} />
          <TextInput
            testID="notes-search-input"
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by title, book, tag, or reflection..."
            placeholderTextColor={colors.text.secondary}
            style={styles.searchInput}
            returnKeyType="search"
            accessibilityLabel="Search notes"
          />
          {searchQuery.length > 0 ? (
            <Pressable
              testID="notes-search-clear"
              onPress={() => setSearchQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={styles.clearSearchBtn}
            >
              <Ionicons name="close" size={16} color={colors.text.secondary} />
            </Pressable>
          ) : null}
        </View>

        {SETTINGS_BY_VIEW[view].length > 0 ? (
          <Pressable
            testID="notes-filter-button"
            onPress={() => setFilterSheetVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Filter and display options"
            style={({ pressed }) => [
              styles.filterBtn,
              activeFilterCount > 0 && styles.filterBtnActive,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name="options-outline"
              size={17}
              color={activeFilterCount > 0 ? colors.accent.keyIdea : colors.text.primary}
            />
            <Text
              style={[
                styles.filterBtnText,
                activeFilterCount > 0 && styles.filterBtnTextActive,
              ]}
            >
              {activeFilterCount > 0 ? `Filters (${activeFilterCount})` : 'Filter'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Lightweight underline tabs on mobile when not drilled into a book and not searching */}
      {!isWide && !isSearching && !selectedBook ? (
        <View style={styles.tabStrip} accessibilityRole="tablist">
          {(
            [
              { id: 'books', label: `Books (${shelves.reduce((sum, s) => sum + s.books.length, 0)})` },
              { id: 'all', label: `All (${filteredNotes.length})` },
              { id: 'tags', label: `Tags (${tagCounts.length})` },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                testID={`notes-tab-${tab.id}`}
                onPress={() => setActiveTab(tab.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.tabItem, active && styles.tabItemActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );

  // Desktop / Tablet Master-Detail split layout
  const renderWideLayout = () => {
    const railWidth = Math.min(440, Math.max(320, Math.round(width * 0.42)));

    return (
      <View testID="notes-wide-split" style={styles.wideSplit}>
        <View style={[styles.wideRail, { width: railWidth }]}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.wideRailContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.accent.keyIdea}
              />
            }
          >
            <View style={styles.wideAllRowWrap}>
              <Pressable
                testID="wide-all-notes-button"
                onPress={() => {
                  setSelectedBook(null);
                  setSelectedChapter(null);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedBook === null }}
                style={[
                  styles.wideAllButton,
                  selectedBook === null && styles.wideAllButtonActive,
                ]}
              >
                <Text
                  style={[
                    styles.wideAllButtonText,
                    selectedBook === null && styles.wideAllButtonTextActive,
                  ]}
                >
                  All notes
                </Text>
                <Text style={styles.wideAllCount}>{filteredNotes.length}</Text>
              </Pressable>
            </View>

            {loading && notes.length === 0 ? (
              renderSkeletons()
            ) : shelves.length === 0 ? (
              <View style={styles.railEmptyWrap}>
                <Text style={styles.railEmptyText}>No books match active filters</Text>
              </View>
            ) : (
              <BookshelfView
                shelves={shelves}
                selectedBook={selectedBook}
                arrangement={shelfArrangement}
                displayMode={booksDisplayMode}
                spineDirection={spineTextDirection}
                recentNotes={recentNotes}
                showRecentStrip={false}
                onSelectBook={handleSelectBook}
                onChangeArrangement={setShelfArrangement}
                onToggleDisplayMode={setBooksDisplayMode}
                onSelectNote={handleOpenNote}
                onSeeAllNotes={() => setSelectedBook(null)}
                renderListFallback={() => (
                  <BookIndexList
                    shelves={shelves}
                    selectedBook={selectedBook}
                    compactRail
                    onSelectBook={handleSelectBook}
                  />
                )}
              />
            )}

            {tagCounts.length > 0 ? (
              <View style={styles.wideTagsBlock}>
                <Text style={styles.wideTagsHeading}>Tags</Text>
                <View style={styles.wideTagsWrap}>
                  {tagCounts.map(([tag, count]) => {
                    const active = selectedTag === tag;
                    return (
                      <Pressable
                        key={tag}
                        onPress={() => setSelectedTag(active ? null : tag)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={[
                          styles.wideTagChip,
                          active && styles.wideTagChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.wideTagText,
                            active && styles.wideTagTextActive,
                          ]}
                        >
                          #{tag} ({count})
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </ScrollView>
        </View>

        <View style={styles.wideMainPane}>
          <ActiveFilterChips
            selectedTag={selectedTag}
            visibility={selectedVisibility}
            onClearTag={() => setSelectedTag(null)}
            onClearVisibility={() => setSelectedVisibility('all')}
            onClearAll={handleClearFilters}
          />

          {selectedBook && !isSearching ? (
            <BookDrillDownPane
              book={selectedBook}
              notes={bookDrillDownNotes}
              chapters={bookChapters}
              selectedChapter={selectedChapter}
              sortBy={sortBy}
              showBackButton={false}
              showNewNoteButton
              headerBanner={renderStatusAndDrafts()}
              onSelectChapter={setSelectedChapter}
              onToggleSort={() => setSortBy(getNextSortMode(sortBy))}
              onNewNote={handleNewNote}
              onOpenNote={handleOpenNote}
              onClearFilters={handleClearFilters}
            />
          ) : (
            <FlatList
              data={loading && notes.length === 0 ? [] : filteredNotes}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.flatListContent}
              ListHeaderComponent={
                <View style={styles.wideListHeader}>
                  {renderStatusAndDrafts()}
                  <View style={styles.wideAllHeaderRow}>
                    <View>
                      <Text style={styles.wideAllTitle}>
                        {isSearching ? 'Search results' : 'All notes'}
                      </Text>
                      <Text style={styles.wideAllSubtitle}>
                        {filteredNotes.length}{' '}
                        {filteredNotes.length === 1 ? 'note' : 'notes'}
                      </Text>
                    </View>
                    <View style={styles.wideAllActions}>
                      <Pressable
                        onPress={() => setSortBy(getNextSortMode(sortBy))}
                        accessibilityRole="button"
                        style={styles.wideSortBtn}
                      >
                        <Text style={styles.wideSortText}>
                          Sort: {getSortLabel(sortBy)}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleNewNote()}
                        accessibilityRole="button"
                        style={styles.wideNewBtn}
                      >
                        <Ionicons name="add" size={16} color={colors.bg.base} />
                        <Text style={styles.wideNewBtnText}>New note</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              }
              ListEmptyComponent={
                loading && notes.length === 0 ? renderSkeletons() : renderEmpty()
              }
              renderItem={({ item }) => (
                <View style={styles.wideCardWrapper}>
                  <NoteCard
                    note={item}
                    showCreatedDate={sortBy === 'created'}
                    onPress={() => handleOpenNote(item.id)}
                  />
                </View>
              )}
            />
          )}
        </View>
      </View>
    );
  };

  // Mobile (< 768px) Single-Pane Layout
  const renderMobileLayout = () => {
    // 1. Instant search bypass
    if (isSearching) {
      return (
        <View style={styles.flexOne}>
          <ActiveFilterChips
            selectedTag={selectedTag}
            visibility={selectedVisibility}
            onClearTag={() => setSelectedTag(null)}
            onClearVisibility={() => setSelectedVisibility('all')}
            onClearAll={handleClearFilters}
          />
          <FlatList
            data={loading && notes.length === 0 ? [] : filteredNotes}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.flatListContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.accent.keyIdea}
              />
            }
            ListHeaderComponent={
              <>
                {renderStatusAndDrafts()}
                <Text style={styles.searchResultsCount}>
                  {filteredNotes.length} matching{' '}
                  {filteredNotes.length === 1 ? 'note' : 'notes'}
                </Text>
              </>
            }
            ListEmptyComponent={
              loading && notes.length === 0 ? renderSkeletons() : renderEmpty()
            }
            renderItem={({ item }) => (
              <NoteCard
                note={item}
                showCreatedDate={sortBy === 'created'}
                onPress={() => handleOpenNote(item.id)}
              />
            )}
          />
        </View>
      );
    }

    // 2. Book Drill-down view
    if (selectedBook) {
      return (
        <View style={styles.flexOne}>
          <ActiveFilterChips
            selectedTag={selectedTag}
            visibility={selectedVisibility}
            onClearTag={() => setSelectedTag(null)}
            onClearVisibility={() => setSelectedVisibility('all')}
            onClearAll={handleClearFilters}
          />
          <BookDrillDownPane
            book={selectedBook}
            notes={bookDrillDownNotes}
            chapters={bookChapters}
            selectedChapter={selectedChapter}
            sortBy={sortBy}
            showBackButton
            showNewNoteButton={false}
            headerBanner={renderStatusAndDrafts()}
            onBack={() => {
              setSelectedBook(null);
              setSelectedChapter(null);
            }}
            onSelectChapter={setSelectedChapter}
            onToggleSort={() => setSortBy(getNextSortMode(sortBy))}
            onNewNote={handleNewNote}
            onOpenNote={handleOpenNote}
            onClearFilters={handleClearFilters}
          />
        </View>
      );
    }

    // 3. All Notes flat list tab
    if (activeTab === 'all') {
      return (
        <View style={styles.flexOne}>
          <ActiveFilterChips
            selectedTag={selectedTag}
            visibility={selectedVisibility}
            onClearTag={() => setSelectedTag(null)}
            onClearVisibility={() => setSelectedVisibility('all')}
            onClearAll={handleClearFilters}
          />
          <FlatList
            data={loading && notes.length === 0 ? [] : filteredNotes}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.flatListContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.accent.keyIdea}
              />
            }
            ListHeaderComponent={renderStatusAndDrafts()}
            ListEmptyComponent={
              loading && notes.length === 0 ? renderSkeletons() : renderEmpty()
            }
            renderItem={({ item }) => (
              <NoteCard
                note={item}
                showCreatedDate={sortBy === 'created'}
                onPress={() => handleOpenNote(item.id)}
              />
            )}
          />
        </View>
      );
    }

    // 4. Tags directory tab
    if (activeTab === 'tags') {
      return (
        <ScrollView
          contentContainerStyle={styles.mobileScrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.accent.keyIdea}
            />
          }
        >
          <ActiveFilterChips
            selectedTag={selectedTag}
            visibility={selectedVisibility}
            onClearTag={() => setSelectedTag(null)}
            onClearVisibility={() => setSelectedVisibility('all')}
            onClearAll={handleClearFilters}
          />
          {renderStatusAndDrafts()}
          {loading && notes.length === 0 ? (
            renderSkeletons()
          ) : tagCounts.length === 0 ? (
            <EmptyState
              icon="pricetags-outline"
              title="No tags yet"
              subtitle="Add tags while writing notes to organize themes across books."
            />
          ) : (
            <View style={styles.tagDirectoryCard}>
              {tagCounts.map(([tag, count], idx) => {
                const isLast = idx === tagCounts.length - 1;
                const active = selectedTag === tag;
                return (
                  <Pressable
                    key={tag}
                    testID={`tag-directory-row-${tag}`}
                    onPress={() => {
                      setSelectedTag(active ? null : tag);
                      setActiveTab('all');
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Filter by tag ${tag}, ${count} notes`}
                    style={({ pressed }) => [
                      styles.tagDirectoryRow,
                      !isLast && styles.rowBorder,
                      active && styles.tagDirectoryRowActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.tagDirectoryText,
                        active && styles.tagDirectoryTextActive,
                      ]}
                    >
                      #{tag}
                    </Text>
                    <View style={styles.tagDirectoryTrailing}>
                      <View style={styles.tagCountBadge}>
                        <Text style={styles.tagCountText}>{count}</Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={colors.text.disabled}
                      />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>
      );
    }

    // 5. Bookshelf root tab (default)
    return (
      <ScrollView
        contentContainerStyle={styles.mobileBooksScrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent.keyIdea}
          />
        }
      >
        <ActiveFilterChips
          selectedTag={selectedTag}
          visibility={selectedVisibility}
          onClearTag={() => setSelectedTag(null)}
          onClearVisibility={() => setSelectedVisibility('all')}
          onClearAll={handleClearFilters}
        />

        <View style={styles.mobileBannerPadding}>{renderStatusAndDrafts()}</View>

        {loading && notes.length === 0 ? (
          <View style={styles.mobileBannerPadding}>{renderSkeletons()}</View>
        ) : filteredNotes.length === 0 ? (
          <View style={styles.mobileBannerPadding}>{renderEmpty()}</View>
        ) : (
          <BookshelfView
            shelves={shelves}
            selectedBook={selectedBook}
            arrangement={shelfArrangement}
            displayMode={booksDisplayMode}
            spineDirection={spineTextDirection}
            recentNotes={recentNotes}
            showRecentStrip={activeFilterCount === 0}
            onSelectBook={handleSelectBook}
            onChangeArrangement={setShelfArrangement}
            onToggleDisplayMode={setBooksDisplayMode}
            onSelectNote={handleOpenNote}
            onSeeAllNotes={() => setActiveTab('all')}
            renderListFallback={() => (
              <BookIndexList
                shelves={shelves}
                selectedBook={selectedBook}
                onSelectBook={handleSelectBook}
              />
            )}
          />
        )}
      </ScrollView>
    );
  };

  return (
    <View style={styles.screen}>
      {renderTopSearchBar()}
      {isWide ? renderWideLayout() : renderMobileLayout()}
      {!isWide ? <AddNoteFAB /> : null}

      <NotesFilterSheet
        visible={filterSheetVisible}
        view={view}
        viewLabel={viewLabel}
        sortBy={sortBy}
        shelfArrangement={shelfArrangement}
        spineDirection={spineTextDirection}
        visibility={selectedVisibility}
        selectedTag={selectedTag}
        tagCounts={sheetTagCounts}
        onClose={() => setFilterSheetVisible(false)}
        onChangeSort={setSortBy}
        onChangeArrangement={setShelfArrangement}
        onChangeSpineDirection={setSpineTextDirection}
        onChangeVisibility={setSelectedVisibility}
        onChangeTag={setSelectedTag}
        onResetFilters={handleResetSheetFilters}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg.base,
  },
  flexOne: {
    flex: 1,
  },
  topChrome: {
    backgroundColor: colors.bg.base,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.hairline,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm + 4,
    paddingBottom: spacing.xs,
  },
  searchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingBottom: spacing.xs + 2,
  },
  searchBox: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radii.controls,
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    color: colors.text.primary,
    paddingVertical: spacing.xs + 2,
  },
  clearSearchBtn: {
    minWidth: 32,
    minHeight: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterBtn: {
    minHeight: 44,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radii.controls,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    backgroundColor: colors.bg.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexShrink: 0,
  },
  filterBtnActive: {
    borderColor: colors.accent.keyIdea,
    backgroundColor: colors.bg.surfaceRaised,
  },
  filterBtnText: {
    ...typography.label,
    fontSize: 13,
    color: colors.text.primary,
  },
  filterBtnTextActive: {
    color: colors.accent.keyIdea,
  },
  tabStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginTop: spacing.xs,
  },
  tabItem: {
    minHeight: 44,
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: colors.accent.keyIdea,
  },
  tabText: {
    ...typography.label,
    color: colors.text.secondary,
  },
  tabTextActive: {
    color: colors.accent.keyIdea,
    fontWeight: '600',
  },
  mobileBooksScrollContent: {
    paddingBottom: 96,
  },
  mobileScrollContent: {
    padding: spacing.md,
    paddingBottom: 96,
  },
  mobileBannerPadding: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
  },
  flatListContent: {
    padding: spacing.md,
    paddingBottom: 96,
  },
  searchResultsCount: {
    ...typography.caption,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  draftCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.bg.surface,
    borderRadius: radii.content,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent.keyIdea,
  },
  draftTextCol: {
    flex: 1,
    minWidth: 0,
  },
  draftTitle: {
    ...typography.label,
    color: colors.text.primary,
  },
  draftMeta: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  draftButton: {
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  draftButtonText: {
    ...typography.label,
    color: colors.accent.keyIdea,
    fontWeight: '600',
  },
  draftButtonMuted: {
    color: colors.text.secondary,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.bg.surface,
    borderRadius: radii.content,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent.danger,
  },
  errorText: {
    ...typography.caption,
    color: colors.text.secondary,
    flex: 1,
  },
  skeletonContainer: {
    gap: spacing.sm,
  },
  skeletonCard: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii.content,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    padding: spacing.md,
    gap: spacing.sm,
  },
  skeletonLine: {
    height: 10,
    borderRadius: 2,
    backgroundColor: colors.bg.surfaceRaised,
  },
  skeletonTitle: {
    width: '45%',
    height: 14,
  },
  skeletonShort: {
    width: '70%',
  },
  tagDirectoryCard: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii.content,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    overflow: 'hidden',
  },
  tagDirectoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.hairline,
  },
  tagDirectoryRowActive: {
    backgroundColor: colors.bg.surfaceRaised,
  },
  tagDirectoryText: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.text.primary,
  },
  tagDirectoryTextActive: {
    color: colors.accent.keyIdea,
  },
  tagDirectoryTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  tagCountBadge: {
    backgroundColor: colors.bg.surfaceRaised,
    borderRadius: radii.controls,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  tagCountText: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  // Wide Master-Detail Styles
  wideSplit: {
    flex: 1,
    flexDirection: 'row',
    minHeight: 0,
  },
  wideRail: {
    borderRightWidth: 1,
    borderRightColor: colors.border.hairline,
    backgroundColor: colors.bg.base,
  },
  wideRailContent: {
    paddingBottom: spacing.xl,
  },
  wideAllRowWrap: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm + 2,
  },
  wideAllButton: {
    minHeight: 44,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radii.controls,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    backgroundColor: colors.bg.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wideAllButtonActive: {
    backgroundColor: colors.bg.surfaceRaised,
    borderColor: colors.accent.keyIdea,
  },
  wideAllButtonText: {
    ...typography.label,
    color: colors.text.primary,
  },
  wideAllButtonTextActive: {
    color: colors.accent.keyIdea,
  },
  wideAllCount: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  railEmptyWrap: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  railEmptyText: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  wideTagsBlock: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    marginTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border.hairline,
  },
  wideTagsHeading: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  wideTagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  wideTagChip: {
    minHeight: 34,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radii.controls,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    backgroundColor: colors.bg.surface,
    justifyContent: 'center',
  },
  wideTagChipActive: {
    backgroundColor: colors.accent.keyIdea,
    borderColor: colors.accent.keyIdea,
  },
  wideTagText: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  wideTagTextActive: {
    color: colors.bg.base,
    fontWeight: '600',
  },
  wideMainPane: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.bg.base,
  },
  wideListHeader: {
    width: '100%',
    maxWidth: layout.readingMaxWidth,
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  wideAllHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  wideAllTitle: {
    ...typography.title,
    color: colors.text.primary,
  },
  wideAllSubtitle: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
  },
  wideAllActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  wideSortBtn: {
    minHeight: 40,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radii.controls,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    backgroundColor: colors.bg.surface,
    justifyContent: 'center',
  },
  wideSortText: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '500',
    color: colors.text.primary,
  },
  wideNewBtn: {
    minHeight: 40,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radii.controls,
    backgroundColor: colors.accent.keyIdea,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  wideNewBtnText: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '600',
    color: colors.bg.base,
  },
  wideCardWrapper: {
    width: '100%',
    maxWidth: layout.readingMaxWidth,
    alignSelf: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
});
