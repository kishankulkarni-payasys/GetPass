import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInputProps,
  TextStyle,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { background, insetSurfaceStyle, raisedSurface } from '../theme/neumorphism';
import { Text, TextInput } from './LocalizedText';
import { formatPlate } from '../utils/formatPlate';

// Shared visual language for the GetPass mobile screens.
export const colors = {
  background,
  card: background,
  border: '#d8e0ea',
  text: '#17202b',
  subtext: '#526171',
  muted: '#718096',
  primary: '#b8410e',
  danger: '#c0392b',
  success: '#1e8e5a',
  warn: '#b8860b',
};

export function ScreenContainer({ children }: { children: React.ReactNode }) {
  return <View style={styles.screen}>{children}</View>;
}

export function LoadingView() {
  return (
    <View style={styles.centered}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <View style={styles.errorBanner}>
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <View style={styles.centered}>
      <Text style={styles.emptyText}>{message}</Text>
    </View>
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
}

export function Button({ label, onPress, disabled, loading, variant = 'primary' }: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <TouchableOpacity
      style={[styles.button, buttonVariantStyles[variant], isDisabled && styles.buttonDisabled]}
      onPress={onPress}
      disabled={isDisabled}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'secondary' ? colors.primary : '#fff'} />
      ) : (
        <Text style={[styles.buttonText, variant === 'secondary' && styles.buttonTextSecondary]}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

export function Card({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function FieldLabel({ label }: { label: string }) {
  return <Text style={styles.fieldLabel}>{label}</Text>;
}

export function Input(props: TextInputProps) {
  return <TextInput {...props} style={[styles.input, props.style]} placeholderTextColor="#999" />;
}

function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateInputValue(value: string): Date {
  if (!value) return new Date();
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

interface DatePickerFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  style?: ViewStyle;
}

// Tappable field that opens the native date picker and reports the selection as a
// YYYY-MM-DD string, so callers can keep treating the date as a plain string.
export function DatePickerField({ value, onChange, placeholder = 'Select date', style }: DatePickerFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [draftDate, setDraftDate] = useState(() => parseDateInputValue(value));

  function openPicker() {
    setDraftDate(parseDateInputValue(value));
    setIsOpen(true);
  }

  function handleAndroidChange(event: DateTimePickerEvent, selected?: Date) {
    setIsOpen(false);
    if (event.type === 'set' && selected) onChange(toDateInputValue(selected));
  }

  function handleIosChange(_event: DateTimePickerEvent, selected?: Date) {
    if (selected) setDraftDate(selected);
  }

  function confirmIosSelection() {
    onChange(toDateInputValue(draftDate));
    setIsOpen(false);
  }

  return (
    <View>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={value ? `Selected date ${value}` : placeholder}
        style={[styles.input, styles.dateField, style]}
        onPress={openPicker}
      >
        <Text style={value ? styles.dateFieldText : styles.dateFieldPlaceholder}>{value || placeholder}</Text>
      </TouchableOpacity>
      {isOpen && Platform.OS === 'android' ? (
        <DateTimePicker value={draftDate} mode="date" display="default" onChange={handleAndroidChange} />
      ) : null}
      {Platform.OS === 'ios' ? (
        <Modal visible={isOpen} transparent animationType="fade" onRequestClose={() => setIsOpen(false)}>
          <View style={styles.datePickerBackdrop}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setIsOpen(false)} />
            <View style={styles.datePickerCard}>
              <DateTimePicker value={draftDate} mode="date" display="spinner" onChange={handleIosChange} />
              <TouchableOpacity style={styles.datePickerConfirmButton} onPress={confirmIosSelection}>
                <Text style={styles.datePickerConfirmText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

export function Pill({ label, tone = 'neutral' }: { label: string; tone?: keyof typeof pillTones }) {
  return (
    <View style={[styles.pill, pillTones[tone]]}>
      <Text style={[styles.pillText, tone === 'neutral' ? null : styles.pillTextOnColor]}>{label}</Text>
    </View>
  );
}

interface PlateBadgeProps {
  value: string;
  size?: 'sm' | 'md';
  style?: ViewStyle;
  textStyle?: TextStyle;
}

// Vehicle number plate badge, used wherever a card or header shows a vehicle number.
export function PlateBadge({ value, size = 'sm', style, textStyle }: PlateBadgeProps) {
  return (
    <View style={[styles.plate, size === 'md' && styles.plateMd, style]}>
      <Text style={[styles.plateText, size === 'md' && styles.plateTextMd, textStyle]}>
        {formatPlate(value)}
      </Text>
    </View>
  );
}

interface StatusBadgeProps {
  label: string;
  color: string;
  dotColor?: string;
  backgroundColor?: string;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

// Dot + colored label badge used for pass/entry/GRN status across list and detail screens.
// Callers keep their own domain-specific tone-to-color mapping and pass the resolved colors in.
export function StatusBadge({ label, color, dotColor, backgroundColor, style, textStyle }: StatusBadgeProps) {
  return (
    <View style={[styles.statusBadge, backgroundColor ? { backgroundColor } : null, style]}>
      <View style={[styles.statusDot, { backgroundColor: dotColor ?? color }]} />
      <Text style={[styles.statusText, { color }, textStyle]}>{label}</Text>
    </View>
  );
}

interface DetailRowProps {
  label: string;
  children: React.ReactNode;
  labelWidth?: string;
  labelStyle?: TextStyle;
  valueStyle?: TextStyle;
  align?: 'row' | 'split';
  style?: ViewStyle;
}

// Label + value row used in detail sections and list-card summaries.
// 'row' lays the label out at a fixed width with a flexible value area (list/queue cards);
// 'split' pushes label and value to opposite ends, both right-aligned text (single-fact rows).
export function DetailRow({
  label,
  children,
  labelWidth = '35%',
  labelStyle,
  valueStyle,
  align = 'row',
  style,
}: DetailRowProps) {
  const displayValue =
    children === null || children === undefined || children === ''
      ? '—'
      : children;
  const isTextValue = typeof displayValue === 'string' || typeof displayValue === 'number';

  if (align === 'split') {
    return (
      <View style={[styles.detailRowSplit, style]}>
        <Text style={[styles.detailLabelSplit, labelStyle]}>{label}</Text>
        <Text style={[styles.detailValueSplit, valueStyle]}>{displayValue}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.detailRow, style]}>
      <Text style={[styles.detailLabel, { width: labelWidth }, labelStyle]}>{label}</Text>
      <View style={styles.detailValue}>
        {isTextValue ? <Text style={valueStyle}>{displayValue}</Text> : displayValue}
      </View>
    </View>
  );
}

const pillTones = StyleSheet.create({
  neutral: { backgroundColor: colors.background },
  good: { backgroundColor: colors.success },
  warn: { backgroundColor: colors.warn },
  crit: { backgroundColor: colors.danger },
  info: { backgroundColor: '#2d6cdf' },
});

const buttonVariantStyles = StyleSheet.create({
  primary: { backgroundColor: colors.primary, shadowColor: '#8f3510', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 0.25, shadowRadius: 4, elevation: 3 },
  secondary: { ...raisedSurface, borderColor: '#d8e0ea' },
  danger: { backgroundColor: colors.danger, shadowColor: '#6f2424', shadowOffset: { width: 3, height: 3 }, shadowOpacity: 0.25, shadowRadius: 4, elevation: 3 },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyText: { color: colors.muted, textAlign: 'center', fontSize: 14 },
  errorBanner: {
    backgroundColor: '#fdecea',
    borderRadius: 8,
    padding: 12,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  errorText: { color: colors.danger, fontSize: 14 },
  button: {
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  buttonTextSecondary: { color: colors.primary },
  card: {
    ...raisedSurface,
    borderRadius: 14,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: colors.subtext, marginBottom: 6, marginTop: 10 },
  input: {
    ...insetSurfaceStyle,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
  },
  dateField: { justifyContent: 'center' },
  dateFieldText: { fontSize: 15, color: colors.text },
  dateFieldPlaceholder: { fontSize: 15, color: '#999' },
  datePickerBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15, 23, 42, 0.4)' },
  datePickerCard: {
    ...raisedSurface,
    borderRadius: 14,
    padding: 16,
    backgroundColor: colors.background,
  },
  datePickerConfirmButton: {
    marginTop: 8,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: colors.primary,
  },
  datePickerConfirmText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, alignSelf: 'flex-start' },
  pillText: { fontSize: 12, fontWeight: '600', color: colors.text },
  pillTextOnColor: { color: '#fff' },
  plate: {
    alignSelf: 'flex-start',
    backgroundColor: '#facc15',
    borderColor: '#17202b',
    borderWidth: 1,
    borderRadius: 3,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  plateMd: { borderRadius: 4, paddingHorizontal: 9, paddingVertical: 4 },
  plateText: { color: '#111827', fontSize: 12, fontWeight: '800', letterSpacing: 0.7 },
  plateTextMd: { fontSize: 14, letterSpacing: 0.8 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 5 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: '700' },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  detailLabel: { color: colors.subtext, fontSize: 12 },
  detailValue: { flex: 1, minWidth: 0 },
  detailRowSplit: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, gap: 10 },
  detailLabelSplit: { color: colors.subtext, fontSize: 12, flex: 1 },
  detailValueSplit: { color: '#15263a', fontSize: 12, fontWeight: '600', flex: 1, textAlign: 'right' },
});
