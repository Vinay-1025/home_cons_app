import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ModalHeader } from '../../components/ModalHeader';
import {
  DraftPhoto,
  OptionalPhotosField,
  uploadOrQueueOptionalPhotos,
} from '../../components/OptionalPhotosField';
import { AppButton, AppCard, BodyText, FormField, SubtitleText } from '../../components/ui';
import { apiClient, extractApiError } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { enqueueOfflineOperation, generateClientId } from '../../services/offlineSync';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { syncAllProjectViews } from '../../store/mutationSync';
import { refreshSyncCountsThunk } from '../../store/networkSlice';
import { addExpenseOptimistic, addPaymentOptimistic } from '../../store/projectSlice';
import { useTheme } from '../../theme/ThemeProvider';
import { formatCurrency, statusLabel, todayIsoDate } from '../../utils/format';

export default function AddExpenseOrPaymentModal() {
  const { sectionId: initialSectionId, purchaseId: initialPurchaseId } = useLocalSearchParams<{
    sectionId?: string;
    purchaseId?: string;
  }>();
  const { theme } = useTheme();
  const dispatch = useAppDispatch();
  const activeProjectId = useAppSelector((s) => s.auth.activeProjectId);
  const isOnline = useAppSelector((s) => s.network.isOnline);

  const [mode, setMode] = useState<'purchase_payment' | 'expense' | 'advance'>(
    initialPurchaseId ? 'purchase_payment' : 'expense'
  );
  const [sectionId] = useState<string | null>(initialSectionId || null);
  const [purchaseId, setPurchaseId] = useState<string | null>(initialPurchaseId || null);
  const [date, setDate] = useState(todayIsoDate());
  const [category, setCategory] = useState<
    'contractor' | 'equipment_rental' | 'transportation' | 'permits' | 'other'
  >('contractor');
  const [title, setTitle] = useState('');
  const [partyName, setPartyName] = useState('');
  const [amount, setAmount] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'bank_transfer' | 'cheque'>(
    'bank_transfer'
  );
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);

  const pendingPurchasesQuery = useQuery({
    queryKey: ['pending-purchases', activeProjectId],
    enabled: Boolean(activeProjectId) && mode === 'purchase_payment',
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.purchases(activeProjectId!));
      return (
        res.data.data.items as Array<{
          _id: string;
          supplierName?: string;
          totalAmount: number;
          pendingAmount: number;
          items: Array<{ materialName: string }>;
        }>
      ).filter((p) => p.pendingAmount > 0);
    },
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      const numAmount = Number(amount);
      const receiptAttachmentIds = await uploadOrQueueOptionalPhotos({
        projectId: activeProjectId!,
        sectionId,
        entityType: mode === 'expense' ? 'expense' : 'payment',
        folder: 'receipts',
        photoStage: 'receipt',
        photos,
        isOnline,
      });

      if (mode === 'purchase_payment') {
        const payload = {
          purchaseId,
          paymentDate: date.trim(),
          amount: numAmount,
          paymentMethod,
          paidToType: 'supplier' as const,
          notes: notes.trim() || undefined,
          receiptAttachments: receiptAttachmentIds,
          clientGeneratedId: generateClientId('pay'),
        };
        if (!isOnline) {
          await enqueueOfflineOperation(activeProjectId!, 'payment', payload);
          dispatch(addPaymentOptimistic({ _id: payload.clientGeneratedId, ...payload }));
          await dispatch(refreshSyncCountsThunk());
          return;
        }
        const res = await apiClient.post(API_ENDPOINTS.projects.payments(activeProjectId!), payload);
        dispatch(addPaymentOptimistic(res.data.data));
      } else if (mode === 'advance') {
        const payload = {
          sectionId,
          paymentDate: date.trim(),
          amount: numAmount,
          paymentMethod,
          paidToType: 'contractor' as const,
          partyName: partyName.trim() || 'Contractor',
          isAdvance: true,
          notes: notes.trim() || undefined,
          receiptAttachments: receiptAttachmentIds,
          clientGeneratedId: generateClientId('adv'),
        };
        if (!isOnline) {
          await enqueueOfflineOperation(activeProjectId!, 'payment', payload);
          dispatch(addPaymentOptimistic({ _id: payload.clientGeneratedId, ...payload }));
          await dispatch(refreshSyncCountsThunk());
          return;
        }
        const res = await apiClient.post(API_ENDPOINTS.projects.payments(activeProjectId!), payload);
        dispatch(addPaymentOptimistic(res.data.data));
      } else {
        const payload = {
          sectionId,
          date: date.trim(),
          category,
          title: title.trim(),
          amount: numAmount,
          initialAmountPaid: paidAmount ? Number(paidAmount) : numAmount,
          paymentMethod,
          paidTo: partyName.trim() || undefined,
          notes: notes.trim() || undefined,
          receiptAttachments: receiptAttachmentIds,
          clientGeneratedId: generateClientId('exp'),
        };
        if (!isOnline) {
          await enqueueOfflineOperation(activeProjectId!, 'expense', payload);
          dispatch(addExpenseOptimistic({ _id: payload.clientGeneratedId, ...payload }));
          await dispatch(refreshSyncCountsThunk());
          return;
        }
        const res = await apiClient.post(API_ENDPOINTS.projects.expenses(activeProjectId!), payload);
        dispatch(addExpenseOptimistic(res.data.data));
      }
    },
    onSuccess: async () => {
      await syncAllProjectViews(activeProjectId);
      router.back();
    },
    onError: (err) => setError(extractApiError(err)),
  });

  const handleSave = () => {
    if (!activeProjectId) return;
    if (!(Number(amount) > 0)) {
      setError('Enter a valid amount greater than zero.');
      return;
    }
    if (mode === 'purchase_payment' && !purchaseId) {
      setError('Select a pending purchase to pay.');
      return;
    }
    if (mode === 'expense' && !title.trim()) {
      setError('Expense title is required.');
      return;
    }
    setError(null);
    submitMutation.mutate();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ModalHeader
        title="Record Expense or Payment"
        subtitle="Payments against purchases never create duplicate expenses"
        onClose={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 14 }}>
          {(
            [
              { key: 'expense', label: 'New Expense' },
              { key: 'purchase_payment', label: 'Pay Purchase' },
              { key: 'advance', label: 'Give Advance' },
            ] as const
          ).map((m) => (
            <Pressable
              key={m.key}
              onPress={() => setMode(m.key)}
              style={[
                styles.chip,
                {
                  flex: 1,
                  alignItems: 'center',
                  backgroundColor:
                    mode === m.key ? theme.colors.primary : theme.colors.secondaryBackground,
                },
              ]}
            >
              <BodyText
                variant="caption"
                style={{
                  color: mode === m.key ? theme.colors.onPrimary : theme.colors.textSecondary,
                }}
              >
                {m.label}
              </BodyText>
            </Pressable>
          ))}
        </View>

        {error ? (
          <BodyText style={{ color: theme.colors.error, marginBottom: 10 }}>{error}</BodyText>
        ) : null}

        {mode === 'purchase_payment' ? (
          <View style={{ marginBottom: 12, gap: 8 }}>
            <SubtitleText small>Select Pending Purchase *</SubtitleText>
            {(pendingPurchasesQuery.data ?? []).map((p) => (
              <AppCard
                key={p._id}
                style={{
                  borderColor: purchaseId === p._id ? theme.colors.primary : theme.colors.border,
                  borderWidth: purchaseId === p._id ? 2 : 1,
                }}
                onPress={() => setPurchaseId(p._id)}
              >
                <BodyText variant="bodyStrong">
                  {p.items.map((i) => i.materialName).join(', ')} ({p.supplierName || 'Supplier'})
                </BodyText>
                <BodyText variant="caption" style={{ color: theme.colors.error }}>
                  Pending: {formatCurrency(p.pendingAmount)} of {formatCurrency(p.totalAmount)}
                </BodyText>
              </AppCard>
            ))}
          </View>
        ) : null}

        {mode === 'expense' ? (
          <>
            <SubtitleText small style={{ marginBottom: 6 }}>
              Category
            </SubtitleText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
              {(['contractor', 'equipment_rental', 'transportation', 'permits', 'other'] as const).map(
                (c) => (
                  <Pressable
                    key={c}
                    onPress={() => setCategory(c)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          category === c ? theme.colors.accent : theme.colors.secondaryBackground,
                      },
                    ]}
                  >
                    <BodyText
                      variant="caption"
                      style={{
                        color: category === c ? theme.colors.onPrimary : theme.colors.textSecondary,
                      }}
                    >
                      {statusLabel(c)}
                    </BodyText>
                  </Pressable>
                )
              )}
            </View>
            <FormField
              label="Expense Title *"
              placeholder="e.g. JCB Excavation Rental"
              value={title}
              onChangeText={setTitle}
            />
          </>
        ) : null}

        <FormField label="Date (YYYY-MM-DD) *" value={date} onChangeText={setDate} />
        {mode !== 'purchase_payment' ? (
          <FormField
            label="Paid To / Party"
            placeholder="Contractor or vendor name"
            value={partyName}
            onChangeText={setPartyName}
          />
        ) : null}
        <FormField
          label="Amount *"
          placeholder="0"
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
        />

        {mode === 'expense' ? (
          <FormField
            label="Amount Paid Now (Leave blank if paid in full)"
            placeholder={amount || '0'}
            keyboardType="numeric"
            value={paidAmount}
            onChangeText={setPaidAmount}
          />
        ) : null}

        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
          {(['cash', 'upi', 'bank_transfer', 'cheque'] as const).map((pm) => (
            <Pressable
              key={pm}
              onPress={() => setPaymentMethod(pm)}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    paymentMethod === pm ? theme.colors.accent : theme.colors.secondaryBackground,
                },
              ]}
            >
              <BodyText
                variant="caption"
                style={{
                  color: paymentMethod === pm ? theme.colors.onPrimary : theme.colors.textSecondary,
                }}
              >
                {pm.toUpperCase()}
              </BodyText>
            </Pressable>
          ))}
        </View>

        <OptionalPhotosField
          label="Receipt / Payment Proof Photos (Optional)"
          helperText="Attach UPI screenshot, cheque image, or vendor bill"
          photos={photos}
          onChange={setPhotos}
        />

        <FormField label="Notes" multiline value={notes} onChangeText={setNotes} />

        <AppButton
          title={
            mode === 'purchase_payment'
              ? 'Record Purchase Payment'
              : mode === 'advance'
              ? 'Record Advance'
              : 'Save Expense'
          }
          loading={submitMutation.isPending}
          onPress={handleSave}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
});
