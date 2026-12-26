import React from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { colors, typography } from '../../constants/theme';
import { useNoteProse } from '../../hooks/useTextSettings';
import { RichSectionInputProps, SectionFormatBarProps } from './types';

/**
 * Native fallback: the rich editor is web-only for now (the app ships as a PWA),
 * so iOS/Android keep the existing plain text box with identical props.
 */
export function RichSectionInput({
  value,
  onChangeText,
  placeholder,
  accessibilityLabel,
  editable = true,
  minHeight,
  onFocus,
  onBlur,
  onSelectionChange,
  onContentSizeChange,
}: RichSectionInputProps) {
  const prose = useNoteProse();
  const [height, setHeight] = React.useState<number | undefined>(undefined);
  return (
    <TextInput
      value={value}
      accessibilityLabel={accessibilityLabel}
      onChangeText={onChangeText}
      onContentSizeChange={(e) => {
        const next = Math.max(minHeight, Math.ceil(e.nativeEvent.contentSize.height));
        setHeight((prev) => (prev === next ? prev : next));
        onContentSizeChange?.(e.nativeEvent.contentSize.width, e.nativeEvent.contentSize.height);
      }}
      onFocus={onFocus}
      onBlur={onBlur}
      onSelectionChange={(e) => {
        const { start, end } = e.nativeEvent.selection;
        onSelectionChange?.(start, end);
      }}
      placeholder={placeholder}
      placeholderTextColor={colors.text.secondary}
      multiline
      scrollEnabled={false}
      textAlignVertical="top"
      autoCapitalize="sentences"
      autoCorrect
      editable={editable}
      style={[styles.input, prose.faces.regular, prose.body, { minHeight }, height ? { height } : null]}
    />
  );
}

/** The native editor is a plain text box, so there is nothing to format. */
export function SectionFormatBar(_props: SectionFormatBarProps) {
  return null;
}

export function KeyboardFit() {
  return null;
}

const styles = StyleSheet.create({
  input: {
    ...typography.body,
    color: colors.text.primary,
    paddingTop: 4,
    paddingBottom: 28,
    paddingHorizontal: 0,
    backgroundColor: 'transparent',
  },
});
