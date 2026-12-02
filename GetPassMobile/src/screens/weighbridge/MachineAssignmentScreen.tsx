import React, { useMemo, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWeighbridgeMachineList } from '../../queries/useWeighbridgeMachineQueries';
import {
  useAssignedMachine,
  useClearAssignedMachine,
  useSetAssignedMachine,
} from '../../queries/useAssignedMachineQueries';
import { ErrorBanner, FieldLabel, LoadingView } from '../../components/ui';
import { ProjectSelect } from '../../components/ProjectSelect';
import type { WeighbridgeMachineOut } from '../../types/weighbridgeMachines';
import { extractErrorMessage } from '../../utils/apiError';
import { background, raisedSurface } from '../../theme/neumorphism';
import { Text } from '../../components/LocalizedText';
import { useLanguage } from '../../i18n/LanguageContext';
import { showErrorToast, showSuccessToast } from '../../utils/toast';

function MachineRow({
  machine,
  isAssigned,
  isSaving,
  onAssign,
}: {
  machine: WeighbridgeMachineOut;
  isAssigned: boolean;
  isSaving: boolean;
  onAssign: (machine: WeighbridgeMachineOut) => void;
}) {
  return (
    <View style={[styles.card, isAssigned && styles.cardAssigned]}>
      <View style={styles.cardHeader}>
        <View style={styles.identity}>
          <Text style={styles.machineName}>{machine.machine_name}</Text>
          <Text style={styles.machineMeta}>{`${machine.project_name} • ${machine.machine_id}`}</Text>
        </View>
        {isAssigned ? (
          <View style={styles.assignedBadge}>
            <Text style={styles.assignedBadgeText}>Assigned</Text>
          </View>
        ) : null}
      </View>
      <TouchableOpacity
        accessibilityRole="button"
        style={[styles.assignButton, (isAssigned || isSaving) && styles.disabledButton]}
        disabled={isAssigned || isSaving}
        onPress={() => onAssign(machine)}
      >
        <Text style={styles.assignButtonText}>
          {isAssigned ? 'This device is using this machine' : 'Assign this device'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

export default function MachineAssignmentScreen() {
  const { t } = useLanguage();
  const [projectFilter, setProjectFilter] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const {
    data: fetchedMachines,
    isLoading,
    isRefetching: isRefreshing,
    error: loadError,
    refetch,
  } = useWeighbridgeMachineList(projectFilter ?? undefined);
  const { data: assignedMachine } = useAssignedMachine();
  const setAssignedMutation = useSetAssignedMachine();
  const clearAssignedMutation = useClearAssignedMachine();

  const errorMessage = actionError ?? (loadError ? extractErrorMessage(loadError, 'Could not load weighbridge machines.') : null);

  // Only active machines can be assigned - the server rejects an inactive one anyway
  // (Backend/app/pass_creation.py's MACHINE_INACTIVE_DETAIL), so filter it out here.
  const assignableMachines = useMemo(
    () => (fetchedMachines ?? []).filter(machine => machine.status === 'active'),
    [fetchedMachines],
  );

  async function assignMachine(machine: WeighbridgeMachineOut) {
    setActionError(null);
    try {
      await setAssignedMutation.mutateAsync({
        project_id: machine.project_id,
        project_name: machine.project_name,
        machine_key: machine.machine_key,
        machine_name: machine.machine_name,
      });
      showSuccessToast(t('Machine assigned to this device'));
    } catch (error) {
      const message = extractErrorMessage(error, 'Could not save the machine assignment.');
      setActionError(message);
      showErrorToast(t('Could not save the machine assignment'));
    }
  }

  function confirmClearAssignment() {
    Alert.alert(
      t('Clear device assignment?'),
      t('This device will not be able to create gate-in passes until a machine is assigned again.'),
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Clear'),
          style: 'destructive',
          onPress: async () => {
            try {
              await clearAssignedMutation.mutateAsync();
              showSuccessToast(t('Device assignment cleared'));
            } catch (error) {
              showErrorToast(extractErrorMessage(error, 'Could not clear the machine assignment.'));
            }
          },
        },
      ],
    );
  }

  if (isLoading) return <LoadingView />;

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <FlatList
        style={styles.flexOne}
        data={assignableMachines}
        keyExtractor={item => String(item.id)}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => { refetch(); }} />}
        ListHeaderComponent={
          <View style={styles.header}>
            {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
            <Text style={styles.introText}>
              Pick the project and machine this device is physically installed at. Every gate-in pass created on
              this device will use it automatically.
            </Text>
            {assignedMachine ? (
              <View style={styles.currentCard}>
                <Text style={styles.currentLabel}>Currently assigned</Text>
                <Text style={styles.currentValue}>{`${assignedMachine.machine_name} • ${assignedMachine.project_name}`}</Text>
                <TouchableOpacity accessibilityRole="button" onPress={confirmClearAssignment}>
                  <Text style={styles.clearLink}>Clear assignment</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <ErrorBanner message={t('No machine is assigned to this device yet. Assign one below before creating gate-in passes.')} />
            )}
            <FieldLabel label="Filter by project" />
            <ProjectSelect value={projectFilter} onChange={setProjectFilter} allowClear style={styles.filterInput} />
          </View>
        }
        ListEmptyComponent={<Text style={styles.emptyText}>No active weighbridge machines found.</Text>}
        renderItem={({ item }) => (
          <MachineRow
            machine={item}
            isAssigned={assignedMachine?.machine_key === item.machine_key}
            isSaving={setAssignedMutation.isPending}
            onAssign={assignMachine}
          />
        )}
        contentContainerStyle={styles.list}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: background },
  flexOne: { flex: 1 },
  list: { paddingHorizontal: 10, paddingBottom: 24 },
  header: { paddingTop: 12 },
  introText: { color: '#17202b', fontSize: 12, lineHeight: 18, marginBottom: 12 },
  currentCard: { ...raisedSurface, borderRadius: 12, padding: 12, marginBottom: 14 },
  currentLabel: { color: '#526171', fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  currentValue: { color: '#15263a', fontSize: 14, fontWeight: '700', marginTop: 4, marginBottom: 8 },
  clearLink: { color: '#a92729', fontSize: 11, fontWeight: '700' },
  filterInput: { marginBottom: 4 },
  card: { ...raisedSurface, borderRadius: 14, padding: 14, marginBottom: 12 },
  cardAssigned: { borderWidth: 1, borderColor: '#238653' },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  identity: { flex: 1 },
  machineName: { color: '#15263a', fontSize: 14, fontWeight: '700' },
  machineMeta: { color: '#526171', fontSize: 11, marginTop: 2 },
  assignedBadge: { backgroundColor: '#e5f4ec', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 },
  assignedBadgeText: { color: '#18734a', fontSize: 9, fontWeight: '700' },
  assignButton: {
    marginTop: 10,
    height: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#b8410e',
  },
  disabledButton: { opacity: 0.55, backgroundColor: '#238653' },
  assignButtonText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  emptyText: { color: '#526171', fontSize: 12, textAlign: 'center', paddingVertical: 18 },
});
