import React from 'react';
import { EModelEndpoint } from 'librechat-data-provider';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { render } from 'test/layout-test-utils';
import { NotificationSeverity } from '~/common';
import SetKeyDialog from './SetKeyDialog';

const mockShowToast = jest.fn();
const mockSaveUserKey = jest.fn();
const mockGetExpiry = jest.fn();

jest.mock('librechat-data-provider/react-query', () => ({
  useRevokeUserKeyMutation: () => ({ mutate: jest.fn(), isLoading: false }),
  useRevokeAllUserKeysMutation: () => ({ mutate: jest.fn(), isLoading: false }),
}));

jest.mock('@librechat/client', () => {
  const actual = jest.requireActual('@librechat/client');
  return {
    ...actual,
    useToastContext: () => ({ showToast: mockShowToast }),
    Dropdown: ({
      value,
      onChange,
      options,
      label,
    }: {
      value: string;
      onChange: (val: string) => void;
      options: string[];
      label?: string;
    }) => (
      <label>
        {label}
        <select aria-label="expiration" value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </label>
    ),
  };
});

jest.mock('~/hooks', () => ({
  useUserKey: () => ({
    getExpiry: mockGetExpiry,
    saveUserKey: mockSaveUserKey,
    isSaving: false,
  }),
  useLocalize: () => (key: string) => key,
  useClockFormat: () => true,
}));

jest.mock('~/utils', () => ({
  ...jest.requireActual('~/utils'),
  logger: {
    error: jest.fn(),
  },
}));

describe('SetKeyDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetExpiry.mockReturnValue(undefined);
  });

  it('defaults expiration to never and hides current expiry label when no key is stored', () => {
    render(
      <SetKeyDialog
        open={true}
        onOpenChange={jest.fn()}
        endpoint="Vectoree"
        endpointType={EModelEndpoint.custom}
        userProvideURL={false}
      />,
    );

    expect(screen.getByLabelText('expiration')).toHaveValue('never');
    expect(screen.queryByText('com_endpoint_config_key_never_expires')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'com_ui_revoke' })).toBeDisabled();
  });

  it('shows never-expires label and enables revoke when a non-expiring key is stored', () => {
    mockGetExpiry.mockReturnValue('never');

    render(
      <SetKeyDialog
        open={true}
        onOpenChange={jest.fn()}
        endpoint="Vectoree"
        endpointType={EModelEndpoint.custom}
        userProvideURL={false}
      />,
    );

    expect(screen.getByText('com_endpoint_config_key_never_expires')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'com_ui_revoke' })).not.toBeDisabled();
  });

  it('shows error toast and keeps dialog open when PUT /api/keys fails', async () => {
    mockSaveUserKey.mockRejectedValueOnce(new Error('HTTP 500'));
    const onOpenChange = jest.fn();

    render(
      <SetKeyDialog
        open={true}
        onOpenChange={onOpenChange}
        endpoint="Vectoree"
        endpointType={EModelEndpoint.custom}
        userProvideURL={false}
      />,
    );

    const apiKeyInput = screen.getByLabelText(/Vectoree API Key/i);
    fireEvent.change(apiKeyInput, { target: { value: 'vtr_test_key' } });
    fireEvent.click(screen.getByRole('button', { name: 'com_ui_submit' }));

    await waitFor(() => {
      expect(mockShowToast).toHaveBeenCalledWith({
        message: 'com_ui_save_key_error',
        status: NotificationSeverity.ERROR,
      });
    });

    expect(mockShowToast).not.toHaveBeenCalledWith(
      expect.objectContaining({ status: NotificationSeverity.SUCCESS }),
    );
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(apiKeyInput).toHaveValue('vtr_test_key');
  });

  it('shows success toast and closes dialog only after saveUserKey resolves', async () => {
    let resolveSave!: () => void;
    mockSaveUserKey.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve;
        }),
    );
    const onOpenChange = jest.fn();

    render(
      <SetKeyDialog
        open={true}
        onOpenChange={onOpenChange}
        endpoint="Vectoree"
        endpointType={EModelEndpoint.custom}
        userProvideURL={false}
      />,
    );

    const apiKeyInput = screen.getByLabelText(/Vectoree API Key/i);
    fireEvent.change(apiKeyInput, { target: { value: 'vtr_test_key' } });
    fireEvent.click(screen.getByRole('button', { name: 'com_ui_submit' }));

    await waitFor(() => {
      expect(mockSaveUserKey).toHaveBeenCalledTimes(1);
    });

    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(mockShowToast).not.toHaveBeenCalled();

    resolveSave();

    await waitFor(() => {
      expect(mockShowToast).toHaveBeenCalledWith({
        message: 'com_ui_save_key_success',
        status: NotificationSeverity.SUCCESS,
      });
    });

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
