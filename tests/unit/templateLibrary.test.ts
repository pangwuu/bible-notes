import {
  upsertTemplate,
  removeTemplate,
  reinsertTemplate,
  draftFromTemplate,
  validateTemplateDraft,
  buildTemplateFromDraft,
  isDraftEqual,
  canAddSection,
  canRemoveSection,
} from '../../src/utils/templateLibrary';
import { NoteTemplate, TEMPLATE_MAX_SECTIONS } from '../../src/types/template';
import { BUILT_IN_TEMPLATES } from '../../src/constants/templates';

const tpl = (id: string, name = id): NoteTemplate => ({
  id,
  name,
  description: '',
  icon: 'star-outline',
  isBuiltIn: false,
  sections: [{ id: 's1', title: 'One' }],
  created_at: 1,
  updated_at: 1,
});

describe('template library list helpers', () => {
  test('upsert appends new templates and replaces existing ones in place', () => {
    const list = [tpl('a'), tpl('b')];
    expect(upsertTemplate(list, tpl('c')).map((t) => t.id)).toEqual(['a', 'b', 'c']);
    const replaced = upsertTemplate(list, tpl('a', 'Renamed'));
    expect(replaced.map((t) => t.name)).toEqual(['Renamed', 'b']);
  });

  test('remove reports the removed template and its position', () => {
    const { templates, removed, index } = removeTemplate([tpl('a'), tpl('b'), tpl('c')], 'b');
    expect(templates.map((t) => t.id)).toEqual(['a', 'c']);
    expect(removed?.id).toBe('b');
    expect(index).toBe(1);
  });

  test('remove of a missing id changes nothing', () => {
    const list = [tpl('a')];
    expect(removeTemplate(list, 'zzz')).toEqual({ templates: list, removed: null, index: -1 });
  });

  test('reinsert puts a template back where it was, and never duplicates it', () => {
    const back = reinsertTemplate([tpl('a'), tpl('c')], tpl('b'), 1);
    expect(back.map((t) => t.id)).toEqual(['a', 'b', 'c']);
    expect(reinsertTemplate(back, tpl('b'), 0)).toBe(back);
    // Index past the end (the list shrank meanwhile) appends.
    expect(reinsertTemplate([tpl('a')], tpl('b'), 5).map((t) => t.id)).toEqual(['a', 'b']);
  });
});

describe('template draft helpers', () => {
  test('a blank draft has one empty section and fails validation on name and section', () => {
    const draft = draftFromTemplate(null);
    expect(draft.sections).toHaveLength(1);
    const errors = validateTemplateDraft(draft)!;
    expect(errors.name).toBeTruthy();
    expect(errors.sections?.[draft.sections[0].id]).toBeTruthy();
  });

  test('copying a built-in names it as a copy', () => {
    const soap = BUILT_IN_TEMPLATES.find((t) => t.id === 'soap')!;
    const draft = draftFromTemplate(soap, { asCopy: true });
    expect(draft.name).toBe(`${soap.name} (copy)`);
    expect(draft.sections.map((s) => s.title)).toEqual(soap.sections.map((s) => s.title));
  });

  test('building trims text, keeps the id and created_at of an existing template', () => {
    const existing = tpl('keep');
    const draft = { ...draftFromTemplate(existing), name: '  Sermon  ' };
    draft.sections = [{ ...draft.sections[0], title: '  Point  ' }];
    const built = buildTemplateFromDraft(draft, existing, 99);
    expect(built).toMatchObject({ id: 'keep', name: 'Sermon', created_at: 1, updated_at: 99, isBuiltIn: false });
    expect(built.sections[0].title).toBe('Point');
  });

  test('new templates get a fresh id', () => {
    const draft = { ...draftFromTemplate(null), name: 'X' };
    expect(buildTemplateFromDraft(draft, null, 42).id).toBe('tpl_42');
  });

  test('dirty check compares content', () => {
    const a = draftFromTemplate(tpl('a'));
    expect(isDraftEqual(a, draftFromTemplate(tpl('a')))).toBe(true);
    expect(isDraftEqual(a, { ...a, name: 'changed' })).toBe(false);
  });

  test('section count limits', () => {
    const one = draftFromTemplate(null);
    expect(canRemoveSection(one)).toBe(false);
    const full = {
      ...one,
      sections: Array.from({ length: TEMPLATE_MAX_SECTIONS }, (_, i) => ({ id: `s${i}`, title: 't' })),
    };
    expect(canAddSection(full)).toBe(false);
    expect(canRemoveSection(full)).toBe(true);
  });
});
