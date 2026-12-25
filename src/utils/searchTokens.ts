/**
 * Generates substrings of 3-15 characters from the username and display name, so
 * users can be found by partial name. Tokens are readable by every signed-in user:
 * never derive them from private data such as the email address.
 */
export function generateSearchTokens(username?: string, displayName?: string): string[] {
  const tokenSet = new Set<string>();

  for (const text of [username, displayName]) {
    const clean = (text || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
    for (let start = 0; start < clean.length; start++) {
      for (let end = start + 3; end <= Math.min(start + 15, clean.length); end++) {
        tokenSet.add(clean.substring(start, end));
      }
    }
    if (clean) tokenSet.add(clean);
  }

  return Array.from(tokenSet);
}
