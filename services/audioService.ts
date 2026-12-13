import { Audio } from 'expo-av';

let currentRecording: Audio.Recording | null = null;

export const audioService = {
  async requestPermissions(): Promise<boolean> {
    const { status } = await Audio.requestPermissionsAsync();
    return status === 'granted';
  },

  async startRecording(): Promise<Audio.Recording | null> {
    if (currentRecording) return currentRecording;
    if (!(await audioService.requestPermissions())) {
      throw new Error('Microphone access is required to record audio.');
    }
    await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
    try {
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      currentRecording = recording;
      return recording;
    } catch (error) {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      throw error;
    }
  },

  async stopRecording(): Promise<string | null> {
    if (!currentRecording) return null;
    const recording = currentRecording;
    currentRecording = null;
    try {
      await recording.stopAndUnloadAsync();
      return recording.getURI();
    } finally {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
    }
  },

  async transcribeAudio(_uri: string): Promise<string> {
    // No transcription backend is configured; never return a fabricated transcript.
    throw new Error('Audio recording is available, but speech-to-text is not configured. Please type your message.');
  },
};
