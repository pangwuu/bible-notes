/**
 * A small in-memory stand-in for the parts of `firebase/firestore` the services use, so a
 * journey can run through several real services over shared data. It does not apply
 * security rules (see tests/rules), and it throws on query operators it doesn't know.
 */
type Data = Record<string, any>;
type Constraint =
  | { kind: 'where'; field: string; op: string; value: unknown }
  | { kind: 'orderBy'; field: string; direction: 'asc' | 'desc' }
  | { kind: 'limit'; count: number };
type DocRef = { id: string; path: string };
type Query = { path: string; constraints: Constraint[] };

const DELETE = Symbol('deleteField');
const NOW = Symbol('serverTimestamp');

const store = new Map<string, Data>();
let nextId = 1;
let clock = Date.now();

/** Every server write gets a later time, so "newest first" is predictable. */
const tick = () => {
  const millis = (clock += 1000);
  return { toMillis: () => millis, toDate: () => new Date(millis), seconds: millis / 1000 };
};

const copy = (value: any): any => {
  if (value === undefined) throw new Error('Firestore rejects undefined field values');
  if (value === NOW) return tick();
  if (Array.isArray(value)) return value.map(copy);
  if (value && typeof value === 'object' && !value.toMillis) {
    return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, copy(v)]));
  }
  return value;
};

const read = (data: Data, field: string) => field.split('.').reduce<any>((v, key) => v?.[key], data);
const comparable = (value: any) => value?.toMillis?.() ?? value;

const matches = (data: Data, { field, op, value }: Extract<Constraint, { kind: 'where' }>) => {
  const actual = read(data, field);
  if (op === '==') return actual === value;
  if (op === 'array-contains') return Array.isArray(actual) && actual.includes(value);
  throw new Error(`inMemoryFirestore does not support "${op}"`);
};

const snapshotOf = (ref: DocRef) => {
  const data = store.get(ref.path);
  return { id: ref.id, ref, exists: () => data !== undefined, data: () => data && copy(data) };
};

const update = (ref: DocRef, changes: Data) => {
  const current = store.get(ref.path);
  if (!current) throw Object.assign(new Error(`No document to update: ${ref.path}`), { code: 'not-found' });
  const next = { ...current };
  for (const [key, value] of Object.entries(changes)) {
    if (value === DELETE) delete next[key];
    else next[key] = copy(value);
  }
  store.set(ref.path, next);
};

const collection = (_db: unknown, ...path: string[]): Query => ({ path: path.join('/'), constraints: [] });
const doc = (parent: Partial<Query>, ...segments: string[]): DocRef => {
  const path = [parent.path, ...(segments.length ? segments : [`auto_${nextId++}`])].filter(Boolean).join('/');
  return { path, id: path.split('/').pop()! };
};

const getDocs = async ({ path, constraints }: Query) => {
  let docs = [...store.keys()]
    .filter((key) => key.startsWith(`${path}/`) && !key.slice(path.length + 1).includes('/'))
    .map((key) => snapshotOf({ path: key, id: key.split('/').pop()! }));
  for (const c of constraints) {
    if (c.kind === 'where') docs = docs.filter((d) => matches(d.data()!, c));
    if (c.kind === 'orderBy') {
      const sign = c.direction === 'desc' ? -1 : 1;
      docs.sort((a, b) => sign * (comparable(read(a.data()!, c.field)) - comparable(read(b.data()!, c.field))));
    }
    if (c.kind === 'limit') docs = docs.slice(0, c.count);
  }
  return { docs, size: docs.length, empty: docs.length === 0, forEach: docs.forEach.bind(docs) };
};

export const firestoreModule = {
  collection,
  doc,
  query: (base: Query, ...added: Constraint[]): Query => ({
    path: base.path,
    constraints: [...base.constraints, ...added],
  }),
  where: (field: string, op: string, value: unknown): Constraint => ({ kind: 'where', field, op, value }),
  orderBy: (field: string, direction: 'asc' | 'desc' = 'asc'): Constraint => ({ kind: 'orderBy', field, direction }),
  limit: (count: number): Constraint => ({ kind: 'limit', count }),
  serverTimestamp: () => NOW,
  deleteField: () => DELETE,
  getDoc: async (ref: DocRef) => snapshotOf(ref),
  getDocs,
  setDoc: async (ref: DocRef, data: Data) => void store.set(ref.path, copy(data)),
  updateDoc: async (ref: DocRef, changes: Data) => update(ref, changes),
  deleteDoc: async (ref: DocRef) => void store.delete(ref.path),
  writeBatch: () => {
    const writes: Array<() => void> = [];
    return {
      set: (ref: DocRef, data: Data) => writes.push(() => store.set(ref.path, copy(data))),
      update: (ref: DocRef, changes: Data) => writes.push(() => update(ref, changes)),
      delete: (ref: DocRef) => writes.push(() => store.delete(ref.path)),
      commit: async () => writes.forEach((write) => write()),
    };
  },
};

export const seed = (path: string, data: Data) => store.set(path, copy(data));
export const reset = () => store.clear();
