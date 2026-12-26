import { PassageReference, PassageSegment, TargetVerseHighlight } from '../../types/note';
import { BibleTranslation } from '../../types/user';
import {
  LinkedSectionInfo,
  LinkedVerseData,
} from '../../utils/verseLinkUtils';
import { colors } from '../../constants/theme';

export interface SectionOption {
  id: string;
  title: string;
  icon?: string;
  color?: string;
}

export interface BibleReaderProps {
  passage: PassageReference;
  activeSegment?: PassageReference | null;
  preferredTranslation?: BibleTranslation;
  preferredVersionId?: number;
  initiallyCollapsed?: boolean;
  style?: any;
  fontSize?: number;
  linkedVerseMap?: Record<string | number, LinkedVerseData | LinkedSectionInfo>;
  onAttachToSection?: (verses: number[], sectionId: string, context?: { book?: string; chapter?: number }) => void;
  onJumpToSection?: (sectionId: string) => void;
  targetHighlightedVerse?: TargetVerseHighlight | null;
  sectionOptions?: SectionOption[];
  onFontSizeChange?: (size: number) => void;
  onVerseLayout?: (verseKey: string, y: number) => void;
  /** Reports a version picked in the reader, so a screen can keep it if the reader remounts. */
  onVersionChange?: (versionId: number) => void;
  onOpenVersionGuide?: () => void;
  onAddPassageSegment?: (segment: PassageSegment) => void;
  /**
   * 'inline' renders the verse action bar under the passage (default).
   * 'docked' pins it to the bottom of the screen so it appears next to the tap.
   */
  actionBarPlacement?: 'inline' | 'docked';
  /** Reports the docked bar's height (0 when hidden) so screens can pad their scroll content. */
  onDockedActionBarHeightChange?: (height: number) => void;
  /** Window-bottom offset for the docked bar, for screens with a tab bar or footer. */
  dockedActionBarBottomOffset?: number;
}

export const DEFAULT_SECTION_OPTIONS: SectionOption[] = [
  { id: 'keyIdea', title: 'Key Idea', icon: 'bulb-outline', color: colors.accent.keyIdea },
  { id: 'question', title: 'Question', icon: 'help-circle-outline', color: colors.accent.question },
  { id: 'application', title: 'Application', icon: 'footsteps-outline', color: colors.accent.application },
];
