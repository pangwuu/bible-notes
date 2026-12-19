jest.mock('../../src/services/authService', () => ({ updateUserProfile: jest.fn() }));
jest.mock('../../src/utils/safeStorage', () => ({
  __esModule: true,
  default: { setItem: jest.fn(() => Promise.resolve()), getItem: jest.fn() },
}));

import { updateUserProfile } from '../../src/services/authService';
import safeStorage from '../../src/utils/safeStorage';
import {
  deleteCustomTemplate,
  restoreCustomTemplate,
  saveCustomTemplate,
} from '../../src/services/customTemplateService';
import { DEFAULT_TEMPLATE } from '../../src/constants/templates';
import { NoteTemplate } from '../../src/types/template';

const tpl = (id: string): NoteTemplate => ({
  id,
  name: `Name ${id}`,
  description: '',
  icon: 'star-outline',
  isBuiltIn: false,
  sections: [{ id: 's1', title: 'One' }],
});

describe('customTemplateService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (updateUserProfile as jest.Mock).mockResolvedValue(undefined);
  });

  test('save upserts into the profile list', async () => {
    await saveCustomTemplate('u1', { custom_templates: [tpl('a')] }, tpl('b'));
    expect(updateUserProfile).toHaveBeenCalledWith('u1', { custom_templates: [tpl('a'), tpl('b')] });
  });

  test('delete returns an undo notice without touching the default', async () => {
    const profile = { custom_templates: [tpl('a'), tpl('b')], settings: { default_template_id: 'soap' } };
    const { notice, write } = deleteCustomTemplate('u1', profile, 'b');
    await write;
    expect(notice).toEqual({ template: tpl('b'), index: 1, wasDefault: false });
    expect(updateUserProfile).toHaveBeenCalledWith('u1', { custom_templates: [tpl('a')] });
    expect(safeStorage.setItem).not.toHaveBeenCalled();
  });

  test('deleting the default template resets the default to the built-in one', async () => {
    const profile = { custom_templates: [tpl('a')], settings: { default_template_id: 'a' } };
    const { notice, write } = deleteCustomTemplate('u1', profile, 'a');
    await write;
    expect(notice?.wasDefault).toBe(true);
    expect(updateUserProfile).toHaveBeenCalledWith('u1', {
      custom_templates: [],
      default_template_id: DEFAULT_TEMPLATE.id,
      settings: { default_template_id: DEFAULT_TEMPLATE.id },
    });
    expect(safeStorage.setItem).toHaveBeenCalledWith('default_template_id', DEFAULT_TEMPLATE.id);
  });

  test('deleting an unknown template does nothing', async () => {
    const { notice, write } = deleteCustomTemplate('u1', { custom_templates: [] }, 'x');
    await write;
    expect(notice).toBeNull();
    expect(updateUserProfile).not.toHaveBeenCalled();
  });

  test('restore puts the template back and reclaims the default if still reset', async () => {
    const after = { custom_templates: [], settings: { default_template_id: DEFAULT_TEMPLATE.id } };
    await restoreCustomTemplate('u1', after, { template: tpl('a'), index: 0, wasDefault: true });
    expect(updateUserProfile).toHaveBeenCalledWith('u1', {
      custom_templates: [tpl('a')],
      default_template_id: 'a',
      settings: { default_template_id: 'a' },
    });
  });

  test('restore leaves a default the user picked in the meantime alone', async () => {
    const after = { custom_templates: [], settings: { default_template_id: 'soap' } };
    await restoreCustomTemplate('u1', after, { template: tpl('a'), index: 0, wasDefault: true });
    expect(updateUserProfile).toHaveBeenCalledWith('u1', { custom_templates: [tpl('a')] });
  });
});
