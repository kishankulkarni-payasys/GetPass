import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import ToastMessage, { BaseToastProps } from 'react-native-toast-message';
import { colors } from './ui';

// Single shared toast host, mounted once near the navigation container (see App.tsx).
// Styled to match this app's success/danger palette (colors.success / colors.danger
// in ui.tsx) instead of the library's default green/red so it reads as part of the
// app rather than a bolted-on library default.
function ToastCard({ text1, accentColor }: { text1?: string; accentColor: string }) {
  return (
    <View style={[styles.card, { borderLeftColor: accentColor }]}>
      <Text style={styles.text} numberOfLines={3}>
        {text1}
      </Text>
    </View>
  );
}

const toastConfig = {
  success: (props: BaseToastProps) => <ToastCard text1={props.text1} accentColor={colors.success} />,
  error: (props: BaseToastProps) => <ToastCard text1={props.text1} accentColor={colors.danger} />,
};

export function AppToast() {
  return <ToastMessage config={toastConfig} />;
}

const styles = StyleSheet.create({
  card: {
    minHeight: 48,
    width: '92%',
    alignSelf: 'center',
    backgroundColor: '#17202b',
    borderLeftWidth: 4,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    justifyContent: 'center',
    elevation: 6,
  },
  text: { color: '#fff', fontSize: 13, fontWeight: '600' },
});
