/**
 * Helper utility for Haptic Feedback (Vibration API) on Mobile Devices
 */
export const triggerHapticFeedback = (pattern: number | number[] = 25) => {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Vibration not permitted or unsupported in iframe context
    }
  }
};
