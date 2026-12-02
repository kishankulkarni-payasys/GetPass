import Toast from 'react-native-toast-message';

// Thin wrapper around react-native-toast-message so screens don't depend on its
// API directly and every toast in the app gets the same timing/position.
// Call sites pass already-translated text (via useLanguage()'s t()), matching
// how ErrorBanner and other feedback components in this app already work.
const DEFAULT_VISIBILITY_TIME_MS = 3000;

export function showSuccessToast(message: string): void {
  Toast.show({ type: 'success', text1: message, visibilityTime: DEFAULT_VISIBILITY_TIME_MS });
}

export function showErrorToast(message: string): void {
  Toast.show({ type: 'error', text1: message, visibilityTime: DEFAULT_VISIBILITY_TIME_MS });
}
