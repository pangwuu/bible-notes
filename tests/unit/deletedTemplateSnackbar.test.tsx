import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default
);
jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({ user: { uid: 'u1' }, profile: { custom_templates: [] } }),
}));
jest.mock('../../src/services/customTemplateService', () => ({
  restoreCustomTemplate: jest.fn(),
}));

import DeletedTemplateSnackbar from '../../src/components/DeletedTemplateSnackbar';
import { announceTemplateDeleted } from '../../src/state/templateTrash';
import { restoreCustomTemplate } from '../../src/services/customTemplateService';
import { NoteTemplate } from '../../src/types/template';

const template: NoteTemplate = {
  id: 't1',
  name: 'Sermon Notes',
  description: '',
  icon: 'star-outline',
  sections: [{ id: 's1', title: 'Point' }],
};

const renderBar = () =>
  render(
    <PaperProvider>
      <DeletedTemplateSnackbar />
    </PaperProvider>
  );

describe('DeletedTemplateSnackbar', () => {
  beforeEach(() => jest.clearAllMocks());

  test('offers Undo after a delete and restores the template', async () => {
    (restoreCustomTemplate as jest.Mock).mockResolvedValueOnce(undefined);
    const screen = await renderBar();
    const notice = { template, index: 2, wasDefault: false };

    await act(async () => announceTemplateDeleted(notice));
    expect(screen.getByText('Deleted "Sermon Notes".')).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByText('Undo'));
    });
    expect(restoreCustomTemplate).toHaveBeenCalledWith('u1', { custom_templates: [] }, notice);
    expect(screen.getByText('Restored "Sermon Notes".')).toBeTruthy();
  });

  test('says when the default for new notes was reset', async () => {
    const screen = await renderBar();
    await act(async () => announceTemplateDeleted({ template, index: 0, wasDefault: true }));
    expect(screen.getByText(/New notes now start with Swedish Method/)).toBeTruthy();
  });

  test('reports a failed Undo', async () => {
    (restoreCustomTemplate as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    const screen = await renderBar();
    await act(async () => announceTemplateDeleted({ template, index: 0, wasDefault: false }));
    await act(async () => {
      fireEvent.press(screen.getByText('Undo'));
    });
    expect(screen.getByText(/Couldn't restore the template/)).toBeTruthy();
  });
});
