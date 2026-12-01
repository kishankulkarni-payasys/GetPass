import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { insetSurfaceStyle, raisedSurface } from '../theme/neumorphism';
import { Text } from './LocalizedText';
import type { ProjectOut } from '../types/projects';
import { useProjectList } from '../queries/useProjectQueries';
import { extractErrorMessage } from '../utils/apiError';

function labelFor(project: ProjectOut): string {
  return project.status === 'inactive' ? `${project.name} (inactive)` : project.name;
}

interface ProjectSelectProps {
  value: number | null;
  onChange: (projectId: number | null) => void;
  disabled?: boolean;
  // Adds an extra row that clears the selection (used for list/assignment project filters;
  // the machine setup form leaves this off since a machine always needs a project).
  allowClear?: boolean;
  clearLabel?: string;
  placeholder?: string;
  style?: ViewStyle;
}

// Lets a screen pick a project by name instead of typing a raw numeric project_id - the
// backend only accepts project_id now (see Backend/app/schemas.py's WeighbridgeMachineCreate).
// Shared by the machine setup form and the machine list/assignment screens' project filter.
export function ProjectSelect({
  value,
  onChange,
  disabled = false,
  allowClear = false,
  clearLabel = 'All projects',
  placeholder = 'Select project',
  style,
}: ProjectSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { data: projects, isLoading, error } = useProjectList();

  const selectedProject = useMemo(
    () => (projects ?? []).find(project => project.id === value) ?? null,
    [projects, value],
  );

  const errorMessage = error ? extractErrorMessage(error, 'Could not load projects.') : null;
  const displayText = selectedProject
    ? labelFor(selectedProject)
    : value === null && allowClear
      ? clearLabel
      : placeholder;
  const isPlaceholder = !selectedProject && !(value === null && allowClear);

  function selectProject(projectId: number | null) {
    setIsOpen(false);
    onChange(projectId);
  }

  return (
    <>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Project: ${displayText}`}
        style={[styles.select, disabled && styles.selectDisabled, style]}
        disabled={disabled}
        onPress={() => setIsOpen(true)}
      >
        <Text style={[styles.selectText, isPlaceholder && styles.placeholderText, disabled && styles.disabledText]}>
          {displayText}
        </Text>
        <Text style={[styles.chevron, disabled && styles.disabledText]}>⌄</Text>
      </TouchableOpacity>
      <Modal visible={isOpen} transparent animationType="fade" onRequestClose={() => setIsOpen(false)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            accessibilityLabel="Close project options"
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setIsOpen(false)}
          />
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Select project</Text>
            {isLoading ? <ActivityIndicator color="#b8410e" /> : null}
            {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
            {!isLoading && !errorMessage && (projects ?? []).length === 0 ? (
              <Text style={styles.emptyText}>No projects found. Ask an admin to add one.</Text>
            ) : null}
            <FlatList
              data={projects ?? []}
              keyExtractor={item => String(item.id)}
              style={styles.optionList}
              ListHeaderComponent={
                allowClear ? (
                  <TouchableOpacity
                    style={[styles.option, value === null && styles.optionSelected]}
                    onPress={() => selectProject(null)}
                  >
                    <Text style={[styles.optionText, value === null && styles.optionTextSelected]}>{clearLabel}</Text>
                  </TouchableOpacity>
                ) : undefined
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.option, item.id === value && styles.optionSelected]}
                  onPress={() => selectProject(item.id)}
                >
                  <Text style={[styles.optionText, item.id === value && styles.optionTextSelected]}>{labelFor(item)}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  select: {
    ...insetSurfaceStyle,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 8,
    paddingHorizontal: 14,
  },
  selectDisabled: { backgroundColor: '#f5f7f9' },
  selectText: { color: '#15263a', fontSize: 13 },
  placeholderText: { color: '#9aa6b1' },
  chevron: { color: '#526171', fontSize: 18, marginTop: -4 },
  disabledText: { color: '#7b8590' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 24 },
  modal: { ...raisedSurface, borderRadius: 16, padding: 16, maxHeight: '70%', elevation: 8 },
  modalTitle: { color: '#15263a', fontSize: 15, fontWeight: '700', marginBottom: 10 },
  optionList: { flexGrow: 0 },
  option: { borderRadius: 8, paddingVertical: 12, paddingHorizontal: 10 },
  optionSelected: { backgroundColor: '#fceee6' },
  optionText: { color: '#15263a', fontSize: 13 },
  optionTextSelected: { color: '#b8410e', fontWeight: '700' },
  errorText: { color: '#a92729', fontSize: 12, marginBottom: 8 },
  emptyText: { color: '#526171', fontSize: 12, marginBottom: 8 },
});
