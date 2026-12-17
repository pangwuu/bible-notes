/**
 * Integration Test for Cloud Firestore Security Rules
 * Runs against the local Firestore Emulator using @firebase/rules-unit-testing
 */

import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

const PROJECT_ID = 'bible-notes-rules-test';
const RULES_PATH = path.resolve(__dirname, '../../firestore.rules');

describe('Firestore Security Rules Integration (Emulator)', () => {
  let testEnv: RulesTestEnvironment | null = null;
  let originalFetchDescriptor: PropertyDescriptor | undefined;
  const isEmulatorAvailable = !!process.env.FIRESTORE_EMULATOR_HOST;

  beforeAll(async () => {
    if (!isEmulatorAvailable) {
      return;
    }
    // jest-expo/winter installs a stubbed global fetch that resolves to undefined;
    // @firebase/rules-unit-testing needs a real HTTP fetch to talk to the local emulator.
    originalFetchDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      writable: true,
      value: (input: string | URL, init?: { method?: string; headers?: Record<string, string>; body?: string }) =>
        new Promise((resolve, reject) => {
          const url = new URL(typeof input === 'string' ? input : input.toString());
          const req = http.request(
            url,
            {
              method: init?.method || 'GET',
              headers: init?.headers,
            },
            (res) => {
              const chunks: Buffer[] = [];
              res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
              res.on('end', () => {
                const rawBody = Buffer.concat(chunks).toString('utf8');
                const status = res.statusCode ?? 0;
                resolve({
                  ok: status >= 200 && status < 300,
                  status,
                  url: url.toString(),
                  text: async () => rawBody,
                  json: async () => JSON.parse(rawBody),
                });
              });
            }
          );
          req.on('error', reject);
          if (init?.body) {
            req.write(init.body);
          }
          req.end();
        }),
    });

    const rules = fs.readFileSync(RULES_PATH, 'utf8');
    const hostPort = process.env.FIRESTORE_EMULATOR_HOST || 'localhost:8080';
    const [host, portStr] = hostPort.split(':');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
        host: host || 'localhost',
        port: parseInt(portStr || '8080', 10),
      },
    });
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
    if (isEmulatorAvailable) {
      if (originalFetchDescriptor) {
        Object.defineProperty(globalThis, 'fetch', originalFetchDescriptor);
      } else {
        delete (globalThis as any).fetch;
      }
    }
  });

  beforeEach(async () => {
    if (testEnv) {
      await testEnv.clearFirestore();
    }
  });

  const conditionalTest = isEmulatorAvailable ? test : test.skip;

  conditionalTest('unauthenticated read is rejected for users collection', async () => {
    if (!testEnv) return;
    const unauthDb = testEnv.unauthenticatedContext().firestore();
    const userRef = doc(unauthDb, 'users/user_123');
    await assertFails(getDoc(userRef));
  });

  conditionalTest('authenticated user can read any profile and update their own', async () => {
    if (!testEnv) return;
    const user1Db = testEnv.authenticatedContext('user_1').firestore();
    const user1Ref = doc(user1Db, 'users/user_1');
    const user2Ref = doc(user1Db, 'users/user_2');

    // Create own profile
    await assertSucceeds(setDoc(user1Ref, { username: 'userone' }));
    // Read another profile
    await assertSucceeds(getDoc(user2Ref));
    // Fail updating another profile
    await assertFails(updateDoc(user2Ref, { username: 'hacked' }));
    // Fail deleting own profile (prohibited by rule)
    await assertFails(deleteDoc(user1Ref));
  });

  conditionalTest('friend note visibility rules: non-friend cannot read private or friends note', async () => {
    if (!testEnv) return;
    // Setup note as admin
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();
      await setDoc(doc(adminDb, 'notes/private_note_1'), {
        user_id: 'alice',
        visibility: 'private',
        book: 'Romans',
      });
      await setDoc(doc(adminDb, 'notes/friend_note_1'), {
        user_id: 'alice',
        visibility: 'friends',
        book: 'Romans',
      });
    });

    const bobDb = testEnv.authenticatedContext('bob').firestore();
    // Cannot read Alice's private note
    await assertFails(getDoc(doc(bobDb, 'notes/private_note_1')));
    // Cannot read Alice's friends note because friendship does not exist
    await assertFails(getDoc(doc(bobDb, 'notes/friend_note_1')));
  });

  test('rule file exists and contains canonical helper definitions', () => {
    const content = fs.readFileSync(RULES_PATH, 'utf8');
    expect(content).toContain('function isAuthenticated()');
    expect(content).toContain('function isOwner(userId)');
    expect(content).toContain('function areFriends(uidA, uidB)');
    expect(content).toContain('match /notes/{noteId}');
    expect(content).toContain('match /friendships/{friendshipId}');
  });

  conditionalTest('deleted_notes: only the owner can trash, read, restore or purge', async () => {
    if (!testEnv) return;
    const ownerDb = testEnv.authenticatedContext('owner_1').firestore();
    const otherDb = testEnv.authenticatedContext('other_1').firestore();

    await assertSucceeds(setDoc(doc(ownerDb, 'deleted_notes/n1'), { user_id: 'owner_1' }));
    await assertFails(setDoc(doc(otherDb, 'deleted_notes/n2'), { user_id: 'owner_1' }));

    await assertSucceeds(getDoc(doc(ownerDb, 'deleted_notes/n1')));
    await assertSucceeds(getDoc(doc(ownerDb, 'deleted_notes/missing')));
    await assertFails(getDoc(doc(otherDb, 'deleted_notes/n1')));

    await assertFails(updateDoc(doc(ownerDb, 'deleted_notes/n1'), { title: 'edited' }));
    await assertFails(deleteDoc(doc(otherDb, 'deleted_notes/n1')));
    await assertSucceeds(deleteDoc(doc(ownerDb, 'deleted_notes/n1')));
  });

  conditionalTest('notifications: allows valid overlap notification and enforces sender, recipient, friendship, note ownership, read flag, and deterministic ID', async () => {
    if (!testEnv) return;
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();
      await setDoc(doc(adminDb, 'friendships/alice_bob'), {
        user_ids: ['alice', 'bob'],
        status: 'accepted',
      });
      await setDoc(doc(adminDb, 'notes/note_alice_1'), {
        user_id: 'alice',
        visibility: 'friends',
      });
      await setDoc(doc(adminDb, 'notes/note_bob_1'), {
        user_id: 'bob',
        visibility: 'friends',
      });
    });

    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const validPayload = {
      id: 'note_alice_1_bob',
      user_id: 'bob',
      type: 'friend_note_exists',
      related_note_id: 'note_alice_1',
      related_user_id: 'alice',
      related_user_name: 'Alice',
      passage_summary: 'Romans 8:28',
      read: false,
    };

    // Denied: random ID
    await assertFails(setDoc(doc(aliceDb, 'notifications/random_id_123'), validPayload));

    // Denied: spoofed related_user_id (doc ID still matches related_note_id + '_' + user_id)
    await assertFails(
      setDoc(doc(aliceDb, 'notifications/note_alice_1_bob'), {
        ...validPayload,
        related_user_id: 'charlie',
      })
    );

    // Denied: sending to yourself
    await assertFails(
      setDoc(doc(aliceDb, 'notifications/note_alice_1_alice'), {
        ...validPayload,
        id: 'note_alice_1_alice',
        user_id: 'alice',
      })
    );

    // Denied: sending to a non-friend
    await assertFails(
      setDoc(doc(aliceDb, 'notifications/note_alice_1_stranger'), {
        ...validPayload,
        id: 'note_alice_1_stranger',
        user_id: 'stranger',
      })
    );

    // Denied: pointing at someone else's note
    await assertFails(
      setDoc(doc(aliceDb, 'notifications/note_bob_1_bob'), {
        ...validPayload,
        id: 'note_bob_1_bob',
        related_note_id: 'note_bob_1',
      })
    );

    // Denied: read: true
    await assertFails(
      setDoc(doc(aliceDb, 'notifications/note_alice_1_bob'), {
        ...validPayload,
        read: true,
      })
    );

    // Allowed: friend with deterministic ID owning the note
    await assertSucceeds(setDoc(doc(aliceDb, 'notifications/note_alice_1_bob'), validPayload));

    // Denied: second write to the same existing ID by the author (evaluated as update, which requires user_id == request.auth.uid)
    await assertFails(setDoc(doc(aliceDb, 'notifications/note_alice_1_bob'), validPayload));
  });
});
