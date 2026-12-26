import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { View, StyleSheet, ScrollView, Pressable, RefreshControl } from 'react-native';
import { Text } from 'react-native-paper';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius } from '../../src/constants/theme';
import { useAuth } from '../../src/context/AuthContext';
import { onNotesChanged } from '../../src/state/noteTrash';
import * as notesService from '../../src/services/notesService';
import { Note } from '../../src/types/note';
import NoteCard from '../../src/components/NoteCard';
import EmptyState from '../../src/components/EmptyState';
import { FriendNoteCard } from '../../src/components/FriendNoteCard';
import { RandomReflectionCard } from '../../src/components/RandomReflectionCard';
import DashboardGreeting from '../../src/components/DashboardGreeting';
import InstallAppCard from '../../src/components/InstallAppCard';
import AddNoteFAB from '../../src/components/AddNoteFAB';
import UnfinishedDrafts from '../../src/components/UnfinishedDrafts';
import { DashboardSection, getPreference, PREFERENCES } from '../../src/state/preferences';
import { usePreference } from '../../src/hooks/usePreference';
import FriendActivityLoadingIndicator from '../../src/components/FriendActivityLoadingIndicator';
import {
  getDashboardFriendActivity,
  selectRandomReflectionNote,
  DashboardFriendActivity,
} from '../../src/services/dashboardService';

export default function DashboardScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const [allUserNotes, setAllUserNotes] = useState<Note[]>([]);
  const [friendActivity, setFriendActivity] = useState<DashboardFriendActivity>({
    intersectingNotes: [],
    otherFriendNotes: [],
    hasFriends: false,
  });
  const [randomNote, setRandomNote] = useState<Note | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingFriendActivity, setLoadingFriendActivity] = useState<boolean>(true);
  const hasLoadedFriendActivityOnceRef = useRef<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [hiddenSections, setHiddenSections] = usePreference(PREFERENCES.dashboardHidden);
  const [sectionOrder] = usePreference(PREFERENCES.dashboardOrder);
  const [recentCount] = usePreference(PREFERENCES.recentNotesCount);
  const [overlapCount] = usePreference(PREFERENCES.overlappingNotesCount);
  const [friendCount] = usePreference(PREFERENCES.friendNotesCount);
  const recentNotes = useMemo(() => allUserNotes.slice(0, recentCount), [allUserNotes, recentCount]);
  const [showAllSharedPassages, setShowAllSharedPassages] = useState(false);
  const [showAllRecentUpdates, setShowAllRecentUpdates] = useState(false);

  const toggleSection = (section: DashboardSection) =>
    setHiddenSections({ ...hiddenSections, [section]: !hiddenSections[section] });

  const loadDashboardData = useCallback(async () => {
    if (!user?.uid) return;
    try {
      // 1. Fetch user notes first (progressive load)
      const notes = await notesService.getUserNotes(user.uid);
      setAllUserNotes(notes);

      // 2. Select a random note, preferring ones that aren't listed under Recent Notes
      const shown = getPreference(PREFERENCES.recentNotesCount);
      const recentIds = new Set(notes.slice(0, shown).map((n) => n.id));
      setRandomNote((prev) => selectRandomReflectionNote(notes, recentIds, prev?.id));
      setLoading(false);

      // 3. Fetch friend activity & intersection data (if social features are enabled)
      if (profile?.settings?.enable_friends !== false) {
        if (!hasLoadedFriendActivityOnceRef.current) {
          setLoadingFriendActivity(true);
        }
        try {
          const socialActivity = await getDashboardFriendActivity(user.uid, notes);
          setFriendActivity(socialActivity);
          hasLoadedFriendActivityOnceRef.current = true;
        } catch (friendErr) {
          console.warn('Dashboard friend activity fetch error:', friendErr);
        } finally {
          setLoadingFriendActivity(false);
        }
      } else {
        setLoadingFriendActivity(false);
      }
    } catch (err) {
      console.warn('Dashboard data fetch error:', err);
      setLoading(false);
      setLoadingFriendActivity(false);
    } finally {
      setRefreshing(false);
    }
  }, [user?.uid, profile?.settings?.enable_friends]);

  // Re-fetch notes every time screen regains focus
  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [loadDashboardData])
  );

  useEffect(() => onNotesChanged(() => loadDashboardData()), [loadDashboardData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadDashboardData();
  }, [loadDashboardData]);

  const handleShuffleRandomNote = useCallback(() => {
    const recentIds = new Set(recentNotes.map((n) => n.id));
    const nextRandom = selectRandomReflectionNote(
      allUserNotes,
      recentIds,
      randomNote?.id
    );
    if (nextRandom) {
      setRandomNote(nextRandom);
    }
  }, [allUserNotes, recentNotes, randomNote?.id]);

  const hasFriendNotes =
    friendActivity.intersectingNotes.length > 0 ||
    friendActivity.otherFriendNotes.length > 0;

  const sections: Record<DashboardSection, React.ReactNode> = {
    recentNotes: (
      <>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionHeading}>Recent Notes</Text>
          <Pressable
            style={styles.hideButton}
            onPress={() => toggleSection('recentNotes')}
            accessibilityRole="button"
            accessibilityState={{ expanded: !hiddenSections.recentNotes }}
            accessibilityLabel={hiddenSections.recentNotes ? 'Show Recent Notes' : 'Hide Recent Notes'}
            hitSlop={8}
          >
            <Ionicons
              name={hiddenSections.recentNotes ? 'eye-outline' : 'eye-off-outline'}
              size={14}
              color={colors.textSecondary}
            />
            <Text style={styles.hideButtonText}>
              {hiddenSections.recentNotes ? 'Show' : 'Hide'}
            </Text>
          </Pressable>
        </View>

        {!hiddenSections.recentNotes && (
          loading && recentNotes.length === 0 ? (
            <View accessibilityRole="progressbar" accessibilityLabel="Loading recent notes">
              {[0, 1].map((idx) => (
                <View key={idx} style={styles.skeletonCard}>
                  <View style={[styles.skeletonLine, styles.skeletonTitle]} />
                  <View style={styles.skeletonLine} />
                </View>
              ))}
            </View>
          ) : recentNotes.length === 0 ? (
            <EmptyState
              icon="book-outline"
              title="No notes yet"
              subtitle="Start reflecting on the Word of God today!"
              actionLabel="Start a note"
              onAction={() => router.push('/note/edit')}
            />
          ) : (
            recentNotes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                onPress={() => router.push({ pathname: '/note/[id]', params: { id: note.id } })}
              />
            ))
          )
        )}
      </>
    ),
    friendsActivity: profile?.settings?.enable_friends !== false && (
          <>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionHeading}>Friends' Activity</Text>
              <Pressable
                style={styles.hideButton}
                onPress={() => toggleSection('friendsActivity')}
                accessibilityRole="button"
                accessibilityState={{ expanded: !hiddenSections.friendsActivity }}
                accessibilityLabel={hiddenSections.friendsActivity ? "Show Friends' Activity" : "Hide Friends' Activity"}
                hitSlop={8}
              >
                <Ionicons
                  name={hiddenSections.friendsActivity ? 'eye-outline' : 'eye-off-outline'}
                  size={14}
                  color={colors.textSecondary}
                />
                <Text style={styles.hideButtonText}>
                  {hiddenSections.friendsActivity ? 'Show' : 'Hide'}
                </Text>
              </Pressable>
            </View>

            {!hiddenSections.friendsActivity && (
              loadingFriendActivity ? (
                <FriendActivityLoadingIndicator
                  message="Checking friend activity..."
                  style={styles.loadingActivityCard}
                />
              ) : !hasFriendNotes ? (
                <View style={styles.friendEmptyCard}>
                  <Ionicons name="people-outline" size={24} color={colors.accentSocial} />
                  <View style={styles.friendEmptyMeta}>
                    <Text style={styles.friendEmptyTitle}>
                      {friendActivity.hasFriends ? 'No shared notes yet' : 'Connect with friends'}
                    </Text>
                    <Text style={styles.friendEmptySubtitle}>
                      {friendActivity.hasFriends
                        ? 'Notes shared by your friends will appear here.'
                        : 'Add friends to discover mutual passage reflections and shared study insights.'}
                    </Text>
                  </View>
                  <Pressable
                    style={styles.findFriendsButton}
                    onPress={() => router.push('/(tabs)/friends')}
                    accessibilityRole="button"
                    accessibilityLabel={friendActivity.hasFriends ? 'Friends' : 'Find Friends'}
                  >
                    <Text style={styles.findFriendsButtonText}>
                      {friendActivity.hasFriends ? 'Friends' : 'Find Friends'}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  {/* Pinned Shared Passages (Intersecting Notes) */}
                  {friendActivity.intersectingNotes.length > 0 ? (
                    <View style={styles.subSectionContainer}>
                      <View style={styles.subSectionHeader}>
                        <Ionicons name="people-outline" size={15} color={colors.accentSocial} />
                        <Text style={styles.subSectionTitle}>Shared Passages</Text>
                      </View>
                      {(showAllSharedPassages
                        ? friendActivity.intersectingNotes
                        : friendActivity.intersectingNotes.slice(0, overlapCount)
                      ).map((item) => (
                        <FriendNoteCard
                          key={`intersecting-${item.note.id}`}
                          item={item}
                          onPress={() =>
                            router.push({ pathname: '/note/[id]', params: { id: item.note.id } })
                          }
                        />
                      ))}
                      {friendActivity.intersectingNotes.length > overlapCount && (
                        <Pressable
                          style={styles.showMoreButton}
                          onPress={() => setShowAllSharedPassages((prev) => !prev)}
                          accessibilityRole="button"
                          accessibilityState={{ expanded: showAllSharedPassages }}
                          accessibilityLabel={
                            showAllSharedPassages
                              ? 'Show fewer shared passages'
                              : `Show all ${friendActivity.intersectingNotes.length} shared passages`
                          }
                        >
                          <Text style={styles.showMoreButtonText}>
                            {showAllSharedPassages
                              ? 'Show less'
                              : `Show all (${friendActivity.intersectingNotes.length})`}
                          </Text>
                          <Ionicons
                            name={showAllSharedPassages ? 'chevron-up' : 'chevron-down'}
                            size={14}
                            color={colors.accentSocial}
                          />
                        </Pressable>
                      )}
                    </View>
                  ) : null}

                  {/* Other Friend Updates */}
                  {friendActivity.otherFriendNotes.length > 0 ? (
                    <View style={styles.subSectionContainer}>
                      {friendActivity.intersectingNotes.length > 0 ? (
                        <View style={styles.subSectionHeader}>
                          <Ionicons name="newspaper-outline" size={14} color={colors.textSecondary} />
                          <Text style={styles.subSectionTitleSecondary}>Recent Updates</Text>
                        </View>
                      ) : null}
                      {(showAllRecentUpdates
                        ? friendActivity.otherFriendNotes
                        : friendActivity.otherFriendNotes.slice(0, friendCount)
                      ).map((item) => (
                        <FriendNoteCard
                          key={`other-${item.note.id}`}
                          item={item}
                          onPress={() =>
                            router.push({ pathname: '/note/[id]', params: { id: item.note.id } })
                          }
                        />
                      ))}
                      {friendActivity.otherFriendNotes.length > friendCount && (
                        <Pressable
                          style={styles.showMoreButton}
                          onPress={() => setShowAllRecentUpdates((prev) => !prev)}
                          accessibilityRole="button"
                          accessibilityState={{ expanded: showAllRecentUpdates }}
                          accessibilityLabel={
                            showAllRecentUpdates
                              ? 'Show fewer recent updates'
                              : `Show all ${friendActivity.otherFriendNotes.length} recent updates`
                          }
                        >
                          <Text style={styles.showMoreButtonText}>
                            {showAllRecentUpdates
                              ? 'Show less'
                              : `Show all (${friendActivity.otherFriendNotes.length})`}
                          </Text>
                          <Ionicons
                            name={showAllRecentUpdates ? 'chevron-up' : 'chevron-down'}
                            size={14}
                            color={colors.accentSocial}
                          />
                        </Pressable>
                      )}
                    </View>
                  ) : null}
                </>
              )
            )}
          </>
        ),
    rediscover: randomNote ? (
          <>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionHeading}>Rediscover a Reflection</Text>
              <Pressable
                style={styles.hideButton}
                onPress={() => toggleSection('rediscover')}
                accessibilityRole="button"
                accessibilityState={{ expanded: !hiddenSections.rediscover }}
                accessibilityLabel={hiddenSections.rediscover ? "Show Rediscover a Reflection" : "Hide Rediscover a Reflection"}
                hitSlop={8}
              >
                <Ionicons
                  name={hiddenSections.rediscover ? 'eye-outline' : 'eye-off-outline'}
                  size={14}
                  color={colors.textSecondary}
                />
                <Text style={styles.hideButtonText}>
                  {hiddenSections.rediscover ? 'Show' : 'Hide'}
                </Text>
              </Pressable>
            </View>
            {!hiddenSections.rediscover && (
              <RandomReflectionCard
                note={randomNote}
                onPress={() =>
                  router.push({ pathname: '/note/[id]', params: { id: randomNote.id } })
                }
                onShuffle={handleShuffleRandomNote}
              />
            )}
          </>
        ) : null,
  };
  const shownSections = sectionOrder.filter((id) => sections[id]);

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accentKeyIdea}
          />
        }
      >
        {/* CLAUDE-STYLE GREETING */}
        <DashboardGreeting />

        <InstallAppCard dismissible />

        <UnfinishedDrafts uid={user?.uid} />

        {shownSections.map((id, index) => (
          <React.Fragment key={id}>
            {index > 0 ? <View style={styles.sectionDivider} /> : null}
            {sections[id]}
          </React.Fragment>
        ))}

        <Pressable
          style={styles.arrangeButton}
          onPress={() => router.push('/settings/dashboard')}
          accessibilityRole="button"
        >
          <Ionicons name="options-outline" size={16} color={colors.textSecondary} />
          <Text style={styles.arrangeButtonText}>Arrange dashboard</Text>
        </Pressable>
      </ScrollView>

      <AddNoteFAB />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  container: {
    padding: spacing.md,
    paddingBottom: 80,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionHeading: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  hideButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.control,
    backgroundColor: colors.bgSurfaceRaised,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  hideButtonText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: colors.borderHairline,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  arrangeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  arrangeButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  subSectionContainer: {
    marginBottom: spacing.sm,
  },
  subSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs + 2,
  },
  subSectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.accentSocial,
  },
  subSectionTitleSecondary: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  friendEmptyCard: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  friendEmptyMeta: {
    flex: 1,
  },
  friendEmptyTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  friendEmptySubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  findFriendsButton: {
    backgroundColor: colors.bgSurfaceRaised,
    borderRadius: radius.control,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  findFriendsButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.accentSocial,
  },
  showMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.bgSurfaceRaised,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    marginTop: 2,
    marginBottom: spacing.xs,
  },
  showMoreButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.accentSocial,
  },
  loadingActivityCard: {
    marginBottom: spacing.sm,
  },
  skeletonCard: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.content,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  skeletonLine: {
    height: 10,
    borderRadius: 2,
    backgroundColor: colors.bgSurfaceRaised,
  },
  skeletonTitle: {
    width: '45%',
    height: 14,
  },
});
