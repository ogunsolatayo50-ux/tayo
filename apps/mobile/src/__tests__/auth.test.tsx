/**
 * Mobile Auth Screen Tests
 */
import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { Alert } from 'react-native';

// Mock expo modules
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({ phone: '+1234567890', mode: 'login' }),
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('expo-local-authentication', () => ({ authenticateAsync: jest.fn().mockResolvedValue({ success: true }) }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../i18n', () => ({ t: (k: string) => k, initI18n: jest.fn().mockResolvedValue('en') }));
jest.mock('../../lib/api', () => ({
  apiFetch: jest.fn(),
  getToken: jest.fn().mockResolvedValue('mock-token'),
  setToken: jest.fn(),
  clearToken: jest.fn(),
  getCurrentUser: jest.fn().mockResolvedValue(null),
  setCurrentUser: jest.fn(),
  clearCurrentUser: jest.fn(),
}));
jest.mock('../../store/authStore', () => ({
  useAuthStore: (selector: (s: { login: jest.Mock }) => unknown) =>
    selector({ login: jest.fn(), logout: jest.fn(), isAuthenticated: false, isLoading: false, user: null, initialize: jest.fn() }),
}));

import LoginScreen from '../(auth)/login';

describe('LoginScreen', () => {
  it('renders login title', () => {
    const { getByText } = render(<LoginScreen />);
    expect(getByText('auth.login')).toBeTruthy();
  });

  it('shows error when submitting empty identifier', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { getByText } = render(<LoginScreen />);
    const loginBtn = getByText('auth.login');
    fireEvent.press(loginBtn);
    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Error', expect.any(String));
    });
  });

  it('switches to OTP mode when toggle pressed', () => {
    const { getByText } = render(<LoginScreen />);
    const toggle = getByText('Use phone OTP instead');
    fireEvent.press(toggle);
    expect(getByText('Use password instead')).toBeTruthy();
  });
});
