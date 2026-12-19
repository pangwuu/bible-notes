/**
 * The in-note template picker (choose only) and the template editor screen
 * (create, edit, delete with undo, inline validation, unsaved-changes guard).
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { render, fireEvent, act } from '@testing-library/react-native';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
let mockParams: Record<string, string> = {};
let mockOptions: any = {};
let mockBeforeRemove: ((e: any) => void) | null = null;
const mockNavigation = {
  setOptions: (o: any) => {
    mockOptions = { ...mockOptions, ...o };
  },
  addListener: (name: string, cb: any) => {
    if (name === 'beforeRemove') mockBeforeRemove = cb;
    return () => {};
  },
  dispatch: jest.fn(),
};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useNavigation: () => mockNavigation,
  useLocalSearchParams: () => mockParams,
}));

let mockProfile: any = { custom_templates: [] };
jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({ user: { uid: 'u1' }, profile: mockProfile, loading: false }),
}));

jest.mock('../../src/services/customTemplateService', () => ({
  saveCustomTemplate: jest.fn(() => Promise.resolve()),
  deleteCustomTemplate: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default
);

import { TemplateManagerModal } from '../../src/components/TemplateManagerModal';
import TemplateEditorScreen from '../../app/templates/[id]';
import { BUILT_IN_TEMPLATES } from '../../src/constants/templates';
import { NoteTemplate } from '../../src/types/template';
import { Alert } from '../../src/utils/alert';
import { saveCustomTemplate, deleteCustomTemplate } from '../../src/services/customTemplateService';
import { onTemplateDeleted } from '../../src/state/templateTrash';

jest.spyOn(Alert, 'alert');

const customTemplate: NoteTemplate = {
  id: 'custom_123',
  name: 'My Custom Method',
  description: 'Custom devotional flow',
  icon: 'star-outline',
  color: '#E3A53D',
  isBuiltIn: false,
  sections: [
    { id: 's1', title: 'Observation', icon: 'eye-outline', color: '#5B93C4', placeholder: 'What do you see?' },
    { id: 's2', title: 'Action', icon: 'walk-outline', color: '#7BA05B', placeholder: 'What will you do?' },
  ],
  created_at: 1,
  updated_at: 1,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockOptions = {};
  mockBeforeRemove = null;
  mockProfile = { custom_templates: [customTemplate] };
});

describe('TemplateManagerModal (choose only)', () => {
  const renderManager = (overrides: Partial<React.ComponentProps<typeof TemplateManagerModal>> = {}) =>
    render(
      <TemplateManagerModal
        visible
        templates={[...BUILT_IN_TEMPLATES, customTemplate]}
        selectedTemplateId="swedish"
        onClose={jest.fn()}
        onSelectTemplate={jest.fn()}
        onManageTemplates={jest.fn()}
        {...overrides}
      />
    );

  test('lists templates without edit or delete controls', async () => {
    const screen = await renderManager();
    expect(screen.getByText('Swedish Method')).toBeTruthy();
    expect(screen.getByText('My Custom Method')).toBeTruthy();
    expect(screen.queryByLabelText(/^Delete /)).toBeNull();
    expect(screen.queryByLabelText(/^Edit /)).toBeNull();
  });

  test('tapping a whole card uses that template and closes', async () => {
    const onSelectTemplate = jest.fn();
    const onClose = jest.fn();
    const screen = await renderManager({ onSelectTemplate, onClose });
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Use My Custom Method'));
    });
    expect(onSelectTemplate).toHaveBeenCalledWith(customTemplate);
    expect(onClose).toHaveBeenCalled();
  });

  test('links to the template library', async () => {
    const onManageTemplates = jest.fn();
    const onClose = jest.fn();
    const screen = await renderManager({ onManageTemplates, onClose });
    await act(async () => {
      fireEvent.press(screen.getByText('Create or edit your templates'));
    });
    expect(onClose).toHaveBeenCalled();
    expect(onManageTemplates).toHaveBeenCalled();
  });

  test('uses system sans rather than SourceSerifPro on template labels', async () => {
    const screen = await renderManager();
    expect(StyleSheet.flatten(screen.getByText('Swedish Method').props.style).fontFamily).toBeUndefined();
  });
});

describe('Template editor screen', () => {
  // The Save button lives in the navigation header, which isn't part of the rendered tree.
  const pressSave = async () => {
    const button = mockOptions.headerRight();
    expect(button.props.accessibilityLabel).toBe('Save template');
    await act(async () => {
      button.props.onPress();
    });
  };

  test('shows errors next to the fields instead of in an alert', async () => {
    mockParams = { id: 'new' };
    const screen = await render(<TemplateEditorScreen />);
    expect(mockOptions.title).toBe('New template');

    await pressSave();
    expect(screen.getByText('Give the template a name.')).toBeTruthy();
    expect(screen.getByText('Give this section a title.')).toBeTruthy();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(saveCustomTemplate).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.changeText(screen.getByLabelText('Template name'), 'Sermon');
    });
    expect(screen.queryByText('Give the template a name.')).toBeNull();
  });

  test('saves a valid new template and goes back', async () => {
    mockParams = { id: 'new' };
    const screen = await render(<TemplateEditorScreen />);
    await act(async () => {
      fireEvent.changeText(screen.getByLabelText('Template name'), 'Discovery Bible Study');
      fireEvent.changeText(screen.getByLabelText('Section 1 title'), 'What does this teach about God?');
    });
    await pressSave();
    expect(saveCustomTemplate).toHaveBeenCalledWith(
      'u1',
      mockProfile,
      expect.objectContaining({
        name: 'Discovery Bible Study',
        isBuiltIn: false,
        sections: [expect.objectContaining({ title: 'What does this teach about God?' })],
      })
    );
    expect(mockRouter.back).toHaveBeenCalled();
  });

  test('can start from a copy of a built-in template', async () => {
    mockParams = { id: 'new', from: 'soap' };
    const screen = await render(<TemplateEditorScreen />);
    expect(screen.getByDisplayValue('SOAP Study (copy)')).toBeTruthy();
  });

  test('asks before discarding unsaved changes, and not otherwise', async () => {
    mockParams = { id: customTemplate.id };
    const screen = await render(<TemplateEditorScreen />);
    expect(mockOptions.title).toBe('Edit template');

    const clean = { preventDefault: jest.fn(), data: { action: { type: 'POP' } } };
    mockBeforeRemove!(clean);
    expect(clean.preventDefault).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.changeText(screen.getByDisplayValue('My Custom Method'), 'Renamed');
    });
    const dirty = { preventDefault: jest.fn(), data: { action: { type: 'POP' } } };
    mockBeforeRemove!(dirty);
    expect(dirty.preventDefault).toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith('Discard changes?', expect.any(String), expect.any(Array));

    const buttons = (Alert.alert as jest.Mock).mock.calls[0][2];
    buttons.find((b: any) => b.text === 'Discard').onPress();
    expect(mockNavigation.dispatch).toHaveBeenCalledWith(dirty.data.action);
  });

  test('deletes straight away, offers undo and leaves without a confirmation dialog', async () => {
    const notice = { template: customTemplate, index: 0, wasDefault: false };
    (deleteCustomTemplate as jest.Mock).mockReturnValue({ notice, write: Promise.resolve() });
    const announced = jest.fn();
    const stop = onTemplateDeleted(announced);

    mockParams = { id: customTemplate.id };
    const screen = await render(<TemplateEditorScreen />);
    await act(async () => {
      fireEvent.press(screen.getByText('Delete template'));
    });

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(deleteCustomTemplate).toHaveBeenCalledWith('u1', mockProfile, customTemplate.id);
    expect(announced).toHaveBeenCalledWith(notice);
    expect(mockRouter.back).toHaveBeenCalled();
    stop();
  });

  test('new templates have no delete button', async () => {
    mockParams = { id: 'new' };
    const screen = await render(<TemplateEditorScreen />);
    expect(screen.queryByText('Delete template')).toBeNull();
  });

  test('explains when the template no longer exists', async () => {
    mockParams = { id: 'gone' };
    const screen = await render(<TemplateEditorScreen />);
    expect(screen.getByText('This template no longer exists')).toBeTruthy();
  });
});
