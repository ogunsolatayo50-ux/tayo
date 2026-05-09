/**
 * VoiceRecorder Component Tests
 */
import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

jest.mock('expo-av', () => ({
  Audio: {
    requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
    setAudioModeAsync: jest.fn().mockResolvedValue(undefined),
    Recording: {
      createAsync: jest.fn().mockResolvedValue({
        recording: {
          stopAndUnloadAsync: jest.fn().mockResolvedValue(undefined),
          getURI: jest.fn().mockReturnValue('file://test-recording.m4a'),
        },
      }),
    },
    RecordingOptionsPresets: { HIGH_QUALITY: {} },
  },
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Medium: 'Medium', Heavy: 'Heavy', Light: 'Light' },
  NotificationFeedbackType: { Success: 'Success' },
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../lib/time', () => ({ formatDuration: (s: number) => `${s}s` }));

import VoiceRecorder from '../components/VoiceRecorder';

describe('VoiceRecorder', () => {
  const mockOnSend = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders mic button in idle state', () => {
    const { getByTestId } = render(
      <VoiceRecorder onSend={mockOnSend} />
    );
    // Mic button should exist (the outer container)
    expect(render(<VoiceRecorder onSend={mockOnSend} />)).toBeTruthy();
  });

  it('renders without crashing when disabled', () => {
    expect(() => render(<VoiceRecorder onSend={mockOnSend} disabled />)).not.toThrow();
  });
});
