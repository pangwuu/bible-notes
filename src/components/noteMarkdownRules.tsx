import React from 'react';
import { StyleSheet, View } from 'react-native';
import { renderRules, type RenderRules } from 'react-native-markdown-display';
import { noteProse } from '../constants/theme';

/**
 * Bullets are drawn as a circle rather than a "•" character: the character's size
 * depends on the font (and the library uses a smaller "·" on iOS), while the editor's
 * marker is a fixed disc. Numbered items keep the library's rendering.
 */
export const noteListItemRule: RenderRules['list_item'] = (node, children, parent, styles, inheritedStyles) => {
  const nearestList = parent.find((p: any) => p.type === 'bullet_list' || p.type === 'ordered_list');
  if (nearestList?.type !== 'bullet_list') {
    return renderRules.list_item!(node, children, parent, styles, inheritedStyles);
  }
  const color = StyleSheet.flatten(styles.bullet_list_icon)?.color;
  return (
    <View key={node.key} style={styles._VIEW_SAFE_list_item}>
      <View style={dot.slot} accessible={false}>
        <View style={[dot.disc, { backgroundColor: color }]} />
      </View>
      <View style={styles._VIEW_SAFE_bullet_list_content}>{children}</View>
    </View>
  );
};

const dot = StyleSheet.create({
  slot: {
    width: noteProse.listIndent,
    height: noteProse.body.lineHeight,
    justifyContent: 'center',
    paddingLeft: noteProse.markerGap,
  },
  disc: {
    width: noteProse.bulletDiameter,
    height: noteProse.bulletDiameter,
    borderRadius: noteProse.bulletDiameter / 2,
  },
});
