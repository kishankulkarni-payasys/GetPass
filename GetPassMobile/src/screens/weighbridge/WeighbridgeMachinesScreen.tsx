import React, { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWeighbridgeMachineList } from '../../queries/useWeighbridgeMachineQueries';
import { DetailRow, ErrorBanner, FieldLabel, Input, LoadingView, StatusBadge } from '../../components/ui';
import type { WeighbridgeMachineOut } from '../../types/weighbridgeMachines';
import { extractErrorMessage } from '../../utils/apiError';
import { background, raisedSurface } from '../../theme/neumorphism';
import { Text } from '../../components/LocalizedText';

function MachineCard({ machine }: { machine: WeighbridgeMachineOut }) {
  const isActive = machine.status === 'active';
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.identity}>
          <Text style={styles.machineName}>{machine.machine_name}</Text>
          <Text style={styles.machineId}>{machine.machine_id}</Text>
        </View>
        <StatusBadge
          label={isActive ? 'Active' : 'Inactive'}
          color={isActive ? '#18734a' : '#526171'}
          backgroundColor={isActive ? '#e5f4ec' : '#eef1f5'}
        />
      </View>
      <View style={styles.details}>
        <DetailRow label="Project" labelWidth="34%">{machine.project_name}</DetailRow>
        <DetailRow label="Location" labelWidth="34%">{machine.location || '-'}</DetailRow>
      </View>
    </View>
  );
}

export default function WeighbridgeMachinesScreen() {
  const [projectFilter, setProjectFilter] = useState('');
  const {
    data: fetchedMachines,
    isLoading,
    isRefetching: isRefreshing,
    error,
    refetch,
  } = useWeighbridgeMachineList(projectFilter.trim() || undefined);
  const errorMessage = error ? extractErrorMessage(error, 'Could not load weighbridge machines.') : null;
  const machines = fetchedMachines ?? [];

  if (isLoading) return <LoadingView />;

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <FlatList
        style={styles.flexOne}
        data={machines}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => { refetch(); }} />}
        ListHeaderComponent={
          <View style={styles.header}>
            {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
            <FieldLabel label="Filter by project ID" />
            <Input
              value={projectFilter}
              onChangeText={setProjectFilter}
              placeholder="Enter project ID"
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.filterInput}
            />
          </View>
        }
        renderItem={({ item }) => <MachineCard machine={item} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No weighbridge machines found.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: background },
  flexOne: { flex: 1 },
  listContent: { paddingBottom: 16 },
  header: { paddingHorizontal: 9, paddingTop: 16 },
  filterInput: { marginBottom: 6 },
  card: { ...raisedSurface, marginHorizontal: 9, marginBottom: 11, padding: 14, borderRadius: 12 },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  identity: { flex: 1 },
  machineName: { color: '#15263a', fontSize: 14, fontWeight: '700' },
  machineId: { color: '#526171', fontSize: 11, marginTop: 2 },
  details: { marginTop: 10, gap: 6 },
  emptyState: { paddingVertical: 32, alignItems: 'center' },
  emptyText: { color: '#64748b', fontSize: 13 },
});
