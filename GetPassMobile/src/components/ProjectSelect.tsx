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

interface MultiProjectSelectProps {
  values: number[];
  onChange: (projectIds: number[]) => void;
  disabled?: boolean;
  placeholder?: string;
  style?: ViewStyle;
}

// Multi-select variant of ProjectSelect - used where a user/assignment can belong to more
// than one project (see Backend/app/schemas.py's UserCreate/UserUpdate `project_ids`).
// Keeps the same trigger + modal pattern as ProjectSelect; selections toggle without closing
// the modal, so an admin can pick several projects before tapping Done.
export function MultiProjectSelect({
  values,
  onChange,
  disabled = false,
  placeholder = 'Select projects',
  style,
}: MultiProjectSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { data: projects, isLoading, error } = useProjectList();

  const selectedProjects = useMemo(
    () => (projects ?? []).filter(project => values.includes(project.id)),
    [projects, values],
  );

  const errorMessage = error ? extractErrorMessage(error, 'Could not load projects.') : null;
  const displayText = selectedProjects.length > 0
    ? selectedProjects.map(labelFor).join(', ')
    : placeholder;
  const isPlaceholder = selectedProjects.length === 0;

  function toggleProject(projectId: number) {
    onChange(
      values.includes(projectId)
        ? values.filter(id => id !== projectId)
        : [...values, projectId],
    );
  }

  return (
    <>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Projects: ${displayText}`}
        style={[styles.select, disabled && styles.selectDisabled, style]}
        disabled={disabled}
        onPress={() => setIsOpen(true)}
      >
        <Text
          numberOfLines={1}
          style={[styles.selectText, styles.selectTextFlex, isPlaceholder && styles.placeholderText, disabled && styles.disabledText]}
        >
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
            <Text style={styles.modalTitle}>Select projects</Text>
            {isLoading ? <ActivityIndicator color="#b8410e" /> : null}
            {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
            {!isLoading && !errorMessage && (projects ?? []).length === 0 ? (
              <Text style={styles.emptyText}>No projects found. Ask an admin to add one.</Text>
            ) : null}
            <FlatList
              data={projects ?? []}
              keyExtractor={item => String(item.id)}
              style={styles.optionList}
              renderItem={({ item }) => {
                const isSelected = values.includes(item.id);
                return (
                  <TouchableOpacity
                    style={[styles.option, isSelected && styles.optionSelected]}
                    onPress={() => toggleProject(item.id)}
                  >
                    <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>
                      {isSelected ? '☑ ' : '☐ '}
                      {labelFor(item)}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.doneButton}
              onPress={() => setIsOpen(false)}
            >
              <Text style={styles.doneButtonText}>Done</Text>
            </TouchableOpacity>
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
  selectTextFlex: { flex: 1, marginRight: 8 },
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
  doneButton: {
    marginTop: 10,
    height: 42,
    borderRadius: 9,
    backgroundColor: '#b8410e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneButtonText: { color: '#fff', fontSize: 13, fontWeight: '700' },
});
