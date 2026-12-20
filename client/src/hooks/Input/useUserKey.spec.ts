jest.mock('librechat-data-provider/react-query', () => ({
  useUserKeyQuery: jest.fn(),
  useUpdateUserKeysMutation: jest.fn(),
}));

jest.mock('~/data-provider', () => ({
  useGetEndpointsQuery: jest.fn(),
}));

import { renderHook, act } from '@testing-library/react';
import { useUserKeyQuery, useUpdateUserKeysMutation } from 'librechat-data-provider/react-query';
import { useGetEndpointsQuery } from '~/data-provider';
import useUserKey from './useUserKey';

const mockUseUserKeyQuery = useUserKeyQuery as jest.Mock;
const mockUseUpdateUserKeysMutation = useUpdateUserKeysMutation as jest.Mock;
const mockUseGetEndpointsQuery = useGetEndpointsQuery as jest.Mock;

describe('useUserKey', () => {
  const mutateAsync = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseGetEndpointsQuery.mockReturnValue({ data: {} });
    mockUseUpdateUserKeysMutation.mockReturnValue({
      mutateAsync,
      isLoading: false,
    });
  });

  it('treats { expiresAt: null } (no key stored in MongoDB) as unconfigured rather than never', () => {
    mockUseUserKeyQuery.mockReturnValue({ data: { expiresAt: null } });

    const { result } = renderHook(() => useUserKey('Vectoree'));

    expect(result.current.getExpiry()).toBeUndefined();
    expect(result.current.checkExpiry()).toBe(false);
  });

  it('treats { expiresAt: "" } and loading state as unconfigured', () => {
    mockUseUserKeyQuery.mockReturnValue({ data: { expiresAt: '' } });
    const emptyHook = renderHook(() => useUserKey(''));
    expect(emptyHook.result.current.getExpiry()).toBeUndefined();
    expect(emptyHook.result.current.checkExpiry()).toBe(false);

    mockUseUserKeyQuery.mockReturnValue({ data: undefined });
    const loadingHook = renderHook(() => useUserKey('Vectoree'));
    expect(loadingHook.result.current.getExpiry()).toBeUndefined();
    expect(loadingHook.result.current.checkExpiry()).toBe(false);
  });

  it('treats { expiresAt: "never" } (stored key without expiry) as configured and non-expiring', () => {
    mockUseUserKeyQuery.mockReturnValue({ data: { expiresAt: 'never' } });

    const { result } = renderHook(() => useUserKey('Vectoree'));

    expect(result.current.getExpiry()).toBe('never');
    expect(result.current.checkExpiry()).toBe(true);
  });

  it('evaluates finite expiry timestamps accurately', () => {
    const futureIso = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    mockUseUserKeyQuery.mockReturnValue({ data: { expiresAt: futureIso } });

    const futureHook = renderHook(() => useUserKey('Vectoree'));
    expect(futureHook.result.current.getExpiry()).toBe(futureIso);
    expect(futureHook.result.current.checkExpiry()).toBe(true);

    const pastIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    mockUseUserKeyQuery.mockReturnValue({ data: { expiresAt: pastIso } });

    const pastHook = renderHook(() => useUserKey('Vectoree'));
    expect(pastHook.result.current.getExpiry()).toBe(pastIso);
    expect(pastHook.result.current.checkExpiry()).toBe(false);
  });

  it('awaits mutateAsync in saveUserKey and propagates errors instead of swallowing them', async () => {
    mockUseUserKeyQuery.mockReturnValue({ data: { expiresAt: null } });
    mutateAsync.mockRejectedValueOnce(new Error('Request failed with status code 500'));

    const { result } = renderHook(() => useUserKey('Vectoree'));

    await expect(
      act(async () => {
        await result.current.saveUserKey('{"apiKey":"test"}', null);
      }),
    ).rejects.toThrow('Request failed with status code 500');

    expect(mutateAsync).toHaveBeenCalledWith({
      name: 'Vectoree',
      value: '{"apiKey":"test"}',
      expiresAt: '',
    });
  });
});
