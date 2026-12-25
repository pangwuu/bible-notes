/**
 * Removes email addresses and ESV keys from every users/{uid} document, for people
 * who have not signed in since the app started doing it for them.
 *
 *   npm install --no-save firebase-admin@13
 *   GOOGLE_APPLICATION_CREDENTIALS=key.json node scripts/privacy/removePublicEmails.js           # dry run
 *   GOOGLE_APPLICATION_CREDENTIALS=key.json node scripts/privacy/removePublicEmails.js --apply
 *
 * Needs Node 22.18+, which can load the shared TypeScript helper directly.
 */

const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { generateSearchTokens } = require('../../src/utils/searchTokens.ts');

const apply = process.argv.includes('--apply');

async function main() {
  initializeApp({ credential: applicationDefault() });
  const db = getFirestore();
  const { docs } = await db.collection('users').get();
  let affected = 0;

  for (const { ref } of docs) {
    const changed = await db.runTransaction(async (tx) => {
      const data = (await tx.get(ref)).data();
      if (!data) return false;

      const updates = {};
      if ('email' in data) updates.email = FieldValue.delete();
      if ('custom_esv_api_key' in data) updates.custom_esv_api_key = FieldValue.delete();
      if (data.settings && 'custom_esv_api_key' in data.settings) {
        updates['settings.custom_esv_api_key'] = FieldValue.delete();
      }
      if (Object.keys(updates).length === 0) return false;

      updates.search_tokens = generateSearchTokens(data.username, data.display_name || data.full_name);
      if (apply) tx.update(ref, updates);
      return true;
    });
    if (changed) affected++;
  }

  console.log(`${apply ? 'Cleaned' : 'Would clean'} ${affected} of ${docs.length} profiles.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
