/**
 * Height a <textarea> needs to show all of its text without scrolling (web only).
 *
 * The textarea's own scrollHeight can't be used: it is max(content, current height), so once
 * the box has been sized up it never reports a smaller number and the box can't shrink.
 * Measuring a hidden copy with height 0 gives the true content height in both directions,
 * without briefly collapsing the real box (which would make the page jump).
 */

const COPIED_PROPERTIES = [
  'boxSizing',
  'width',
  'fontFamily',
  'fontSize',
  'fontStyle',
  'fontWeight',
  'fontVariant',
  'letterSpacing',
  'lineHeight',
  'textIndent',
  'textTransform',
  'wordSpacing',
  'wordBreak',
  'overflowWrap',
  'whiteSpace',
  'tabSize',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'borderTopStyle',
  'borderRightStyle',
  'borderBottomStyle',
  'borderLeftStyle',
] as const;

let mirror: HTMLTextAreaElement | null = null;

function getMirror(): HTMLTextAreaElement {
  if (mirror && mirror.isConnected) return mirror;
  mirror = document.createElement('textarea');
  mirror.setAttribute('aria-hidden', 'true');
  mirror.tabIndex = -1;
  const s = mirror.style;
  s.position = 'absolute';
  s.top = '0';
  s.left = '-10000px';
  s.visibility = 'hidden';
  s.pointerEvents = 'none';
  s.overflow = 'hidden';
  s.height = '0';
  s.minHeight = '0';
  s.maxHeight = 'none';
  s.margin = '0';
  document.body.appendChild(mirror);
  return mirror;
}

export function measureTextareaHeight(node: HTMLTextAreaElement): number {
  const computed = window.getComputedStyle(node);
  const copy = getMirror();
  for (const prop of COPIED_PROPERTIES) {
    copy.style[prop] = computed[prop];
  }
  copy.value = node.value;
  let height = copy.scrollHeight;
  if (computed.boxSizing === 'border-box') {
    height += parseFloat(computed.borderTopWidth) + parseFloat(computed.borderBottomWidth);
  }
  return height;
}
