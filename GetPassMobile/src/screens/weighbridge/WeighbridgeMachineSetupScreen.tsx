import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  useCreateWeighbridgeMachine,
  useDeleteWeighbridgeMachine,
  useUpdateWeighbridgeMachine,
  useWeighbridgeMachineList,
} from '../../queries/useWeighbridgeMachineQueries';
import { ErrorBanner, FieldLabel, Input, LoadingView } from '../../components/ui';
import { ProjectSelect } from '../../components/ProjectSelect';
import type { WeighbridgeMachineOut } from '../../types/weighbridgeMachines';
import { extractErrorMessage } from '../../utils/apiError';
import { background, raisedSurface } from '../../theme/neumorphism';
import { Text } from '../../components/LocalizedText';
import { useLanguage } from '../../i18n/LanguageContext';
import { showErrorToast, showSuccessToast } from '../../utils/toast';

const MIN_FIELD_LENGTH = 1;

interface MachineFormState {
  projectId: number | null;
  machineId: string;
  machineName: string;
  machineKey: string;
  location: string;
}

const EMPTY_FORM: MachineFormState = {
  projectId: null,
  machineId: '',
  machineName: '',
  machineKey: '',
  location: '',
};

function matchesSearch(machine: WeighbridgeMachineOut, query: string): boolean {
  const haystacks = [machine.project_name, String(machine.project_id), machine.machine_name, machine.machine_id];
  return haystacks.some(value => value.toLocaleLowerCase().includes(query));
}

function MachineCard({
  machine,
  isMutating,
  onEdit,
  onToggleActive,
  onDelete,
}: {
  machine: WeighbridgeMachineOut;
  isMutating: boolean;
  onEdit: (machine: WeighbridgeMachineOut) => void;
  onToggleActive: (machine: WeighbridgeMachineOut) => void;
  onDelete: (machine: WeighbridgeMachineOut) => void;
}) {
  const isActive = machine.status === 'active';
  return (
    <View style={styles.machineCard}>
      <View style={styles.machineHeader}>
        <View style={styles.machineDetails}>
          <Text style={styles.machineName}>{machine.machine_name}</Text>
          <Text style={styles.machineMeta}>{`${machine.project_name} • ${machine.machine_id}`}</Text>
          <Text style={[styles.machineMeta, !machine.location && styles.machineMetaMuted]}>
            {machine.location || 'No location'}
          </Text>
        </View>
        <View style={[styles.activeBadge, !isActive && styles.inactiveBadge]}>
          <Text style={[styles.activeBadgeText, !isActive && styles.inactiveBadgeText]}>
            {isActive ? 'ACTIVE' : 'INACTIVE'}
          </Text>
        </View>
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.actionButton, styles.editButton, isMutating && styles.disabledButton]}
          disabled={isMutating}
          onPress={() => onEdit(machine)}
        >
          <Text style={[styles.actionText, styles.editText, isMutating && styles.disabledText]}>Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.actionButton, isActive ? styles.deactivateButton : styles.activateButton, isMutating && styles.disabledButton]}
          disabled={isMutating}
          onPress={() => onToggleActive(machine)}
        >
          <Text style={[styles.actionText, isActive && styles.deactivateText, isMutating && styles.disabledText]}>
            {isActive ? 'Deactivate' : 'Activate'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.actionButton, styles.deleteButton, isMutating && styles.disabledDeleteButton]}
          disabled={isMutating}
          onPress={() => onDelete(machine)}
        >
          <Text style={[styles.actionText, isMutating && styles.disabledText]}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function MachineForm({ form, onChange }: { form: MachineFormState; onChange: (form: MachineFormState) => void }) {
  return (
    <>
      <FieldLabel label="Project *" />
      <ProjectSelect value={form.projectId} onChange={projectId => onChange({ ...form, projectId })} />
      <FieldLabel label="Machine ID *" />
      <Input value={form.machineId} onChangeText={value => onChange({ ...form, machineId: value })} autoCapitalize="none" placeholder="Machine ID" />
      <FieldLabel label="Machine name *" />
      <Input value={form.machineName} onChangeText={value => onChange({ ...form, machineName: value })} placeholder="Machine name" />
      <FieldLabel label="Machine key *" />
      <Input value={form.machineKey} onChangeText={value => onChange({ ...form, machineKey: value })} autoCapitalize="none" placeholder="Unique machine key" />
      <FieldLabel label="Location" />
      <Input value={form.location} onChangeText={value => onChange({ ...form, location: value })} placeholder="Location (optional)" />
    </>
  );
}

function isFormValid(form: MachineFormState): boolean {
  return (
    form.projectId !== null &&
    form.machineId.trim().length >= MIN_FIELD_LENGTH &&
    form.machineName.trim().length >= MIN_FIELD_LENGTH &&
    form.machineKey.trim().length >= MIN_FIELD_LENGTH
  );
}

export default function WeighbridgeMachineSetupScreen() {
  const { t } = useLanguage();
  const { data: fetchedMachines, isLoading, isRefetching: isRefreshing, error: loadError, refetch } = useWeighbridgeMachineList();
  const [actionError, setActionError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState<MachineFormState>(EMPTY_FORM);
  const [editingMachine, setEditingMachine] = useState<WeighbridgeMachineOut | null>(null);
  const [editForm, setEditForm] = useState<MachineFormState>(EMPTY_FORM);
  const [mutatingMachineId, setMutatingMachineId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const createMutation = useCreateWeighbridgeMachine();
  const updateMutation = useUpdateWeighbridgeMachine();
  const deleteMutation = useDeleteWeighbridgeMachine();
  const isSubmitting = createMutation.isPending;
  const isSavingEdit = updateMutation.isPending && editingMachine !== null;

  const errorMessage = actionError ?? (loadError ? extractErrorMessage(loadError, 'Could not load weighbridge machines.') : null);

  const visibleMachines = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    if (!query) return fetchedMachines ?? [];
    return (fetchedMachines ?? []).filter(candidate => matchesSearch(candidate, query));
  }, [fetchedMachines, searchQuery]);

  function closeCreateForm() {
    if (isSubmitting) return;
    setCreateForm(EMPTY_FORM);
    setShowCreateForm(false);
  }

  async function handleCreate() {
    if (createForm.projectId === null) return;
    setActionError(null);
    try {
      await createMutation.mutateAsync({
        project_id: createForm.projectId,
        machine_id: createForm.machineId.trim(),
        machine_name: createForm.machineName.trim(),
        machine_key: createForm.machineKey.trim(),
        location: createForm.location.trim() || null,
      });
      showSuccessToast(t('Machine created'));
      closeCreateForm();
    } catch (error) {
      const message = extractErrorMessage(error, 'Could not create that machine.');
      setActionError(message);
      showErrorToast(message);
    }
  }

  function openEditModal(target: WeighbridgeMachineOut) {
    setActionError(null);
    setEditingMachine(target);
    setEditForm({
      projectId: target.project_id,
      machineId: target.machine_id,
      machineName: target.machine_name,
      machineKey: target.machine_key,
      location: target.location ?? '',
    });
  }

  function closeEditModal() {
    if (isSavingEdit) return;
    setEditingMachine(null);
  }

  async function handleSaveEdit() {
    if (!editingMachine || editForm.projectId === null) return;
    setActionError(null);
    setMutatingMachineId(editingMachine.id);
    try {
      await updateMutation.mutateAsync({
        machineId: editingMachine.id,
        payload: {
          project_id: editForm.projectId,
          machine_id: editForm.machineId.trim(),
          machine_name: editForm.machineName.trim(),
          machine_key: editForm.machineKey.trim(),
          location: editForm.location.trim() || null,
        },
      });
      showSuccessToast(t('Machine updated'));
      setEditingMachine(null);
    } catch (error) {
      const message = extractErrorMessage(error, 'Could not update that machine.');
      setActionError(message);
      showErrorToast(message);
    } finally {
      setMutatingMachineId(null);
    }
  }

  async function handleToggleActive(target: WeighbridgeMachineOut) {
    setActionError(null);
    setMutatingMachineId(target.id);
    try {
      await updateMutation.mutateAsync({
        machineId: target.id,
        payload: { status: target.status === 'active' ? 'inactive' : 'active' },
      });
      showSuccessToast(t(target.status === 'active' ? 'Machine deactivated' : 'Machine activated'));
    } catch (error) {
      const message = extractErrorMessage(error, 'Could not update that machine.');
      setActionError(message);
      showErrorToast(message);
    } finally {
      setMutatingMachineId(null);
    }
  }

  async function performDelete(target: WeighbridgeMachineOut) {
    setActionError(null);
    setMutatingMachineId(target.id);
    try {
      await deleteMutation.mutateAsync(target.id);
      showSuccessToast(t('Machine deleted'));
    } catch (error) {
      const message = extractErrorMessage(error, 'Could not delete that machine.');
      setActionError(message);
      showErrorToast(message);
    } finally {
      setMutatingMachineId(null);
    }
  }

  function confirmDelete(target: WeighbridgeMachineOut) {
    Alert.alert(
      t('Delete machine?'),
      t(`Delete ${target.machine_name}? This cannot be undone.`),
      [
        { text: t('Cancel'), style: 'cancel' },
        { text: t('Delete'), style: 'destructive', onPress: () => { performDelete(target); } },
      ],
    );
  }

  if (isLoading) return <LoadingView />;

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <FlatList
        style={styles.flexOne}
        data={visibleMachines}
        keyExtractor={item => String(item.id)}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => { refetch(); }} />}
        ListHeaderComponent={
          <>
            {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
            <TouchableOpacity
              accessibilityRole="button"
              style={[styles.addButton, styles.addButtonCompact]}
              onPress={() => setShowCreateForm(true)}
            >
              <Text style={styles.addButtonText}>Add machine</Text>
            </TouchableOpacity>
            <Input
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search machines..."
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.searchInput}
            />
          </>
        }
        ListEmptyComponent={<Text style={styles.emptyText}>No weighbridge machines found.</Text>}
        renderItem={({ item }) => (
          <MachineCard
            machine={item}
            isMutating={mutatingMachineId === item.id}
            onEdit={openEditModal}
            onToggleActive={handleToggleActive}
            onDelete={confirmDelete}
          />
        )}
        contentContainerStyle={styles.list}
      />

      <Modal visible={showCreateForm} transparent animationType="fade" onRequestClose={closeCreateForm}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <TouchableOpacity
            accessibilityLabel="Close create machine form"
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={closeCreateForm}
          />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Set up a weighbridge machine</Text>
                <Text style={styles.modalCopy}>Register a machine for a project.</Text>
              </View>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" style={styles.closeButton} disabled={isSubmitting} onPress={closeCreateForm}>
                <Text style={styles.closeButtonText}>×</Text>
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalBody}>
              <MachineForm form={createForm} onChange={setCreateForm} />
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.addButton, styles.submitButton, !isFormValid(createForm) && styles.disabledButton]}
                disabled={!isFormValid(createForm) || isSubmitting}
                onPress={handleCreate}
              >
                {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.addButtonText}>Create machine</Text>}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={editingMachine !== null} transparent animationType="fade" onRequestClose={closeEditModal}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <TouchableOpacity
            accessibilityLabel="Close edit machine form"
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={closeEditModal}
          />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Edit weighbridge machine</Text>
                <Text style={styles.modalCopy}>Update this machine's project and identity details.</Text>
              </View>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" style={styles.closeButton} disabled={isSavingEdit} onPress={closeEditModal}>
                <Text style={styles.closeButtonText}>×</Text>
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalBody}>
              <MachineForm form={editForm} onChange={setEditForm} />
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.addButton, styles.submitButton, !isFormValid(editForm) && styles.disabledButton]}
                disabled={!isFormValid(editForm) || isSavingEdit}
                onPress={handleSaveEdit}
              >
                {isSavingEdit ? <ActivityIndicator color="#fff" /> : <Text style={styles.addButtonText}>Save changes</Text>}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: background },
  flexOne: { flex: 1 },
  list: { paddingHorizontal: 10, paddingBottom: 24 },
  addButton: {
    height: 42,
    marginTop: 16,
    marginBottom: 10,
    borderRadius: 9,
    backgroundColor: '#b8410e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonCompact: { alignSelf: 'flex-end', width: 150, paddingHorizontal: 12 },
  addButtonText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  searchInput: { marginBottom: 12 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', paddingHorizontal: 16 },
  modalCard: { ...raisedSurface, maxHeight: '88%', borderRadius: 16, overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 10 },
  modalBody: { paddingHorizontal: 16, paddingBottom: 16 },
  modalTitle: { color: '#15263a', fontSize: 15, fontWeight: '700', marginBottom: 4 },
  modalCopy: { color: '#526171', fontSize: 11, maxWidth: 260 },
  closeButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#eef1f5', alignItems: 'center', justifyContent: 'center' },
  closeButtonText: { color: '#526171', fontSize: 22, lineHeight: 24 },
  submitButton: { marginTop: 14, marginBottom: 0 },
  machineCard: { ...raisedSurface, borderRadius: 14, padding: 14, marginBottom: 12 },
  machineHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  machineDetails: { flex: 1, paddingRight: 8 },
  machineName: { color: '#15263a', fontSize: 14, fontWeight: '700' },
  machineMeta: { color: '#526171', fontSize: 11, marginTop: 2 },
  machineMetaMuted: { color: '#9aa6b1', fontStyle: 'italic' },
  activeBadge: { backgroundColor: '#e5f4ec', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 },
  activeBadgeText: { color: '#18734a', fontSize: 9, fontWeight: '700' },
  inactiveBadge: { backgroundColor: '#eef1f5' },
  inactiveBadgeText: { color: '#526171' },
  buttonRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  actionButton: { flex: 1, height: 36, borderRadius: 8, paddingVertical: 6, alignItems: 'center', justifyContent: 'center' },
  editButton: { backgroundColor: '#eef1f5' },
  editText: { color: '#15263a' },
  deactivateButton: { backgroundColor: '#c99217' },
  activateButton: { backgroundColor: '#238653' },
  deleteButton: { backgroundColor: '#a92729' },
  disabledButton: { opacity: 0.55 },
  disabledDeleteButton: { backgroundColor: '#d09494' },
  actionText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  deactivateText: { color: '#161616' },
  disabledText: { color: '#7b8590' },
  emptyText: { color: '#526171', fontSize: 12, textAlign: 'center', paddingVertical: 18 },
});
