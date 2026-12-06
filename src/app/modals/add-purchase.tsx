import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ModalHeader } from '../../components/ModalHeader';
import { AppButton, AppCard, BodyText, FormField, SubtitleText, TitleText } from '../../components/ui';
import { apiClient, extractApiError } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { enqueueOfflineOperation, generateClientId } from '../../services/offlineSync';
import { useAuthStore } from '../../store/authStore';
import { useNetworkStore } from '../../store/networkStore';
import { useTheme } from '../../theme/ThemeProvider';
import { formatCurrency, todayIsoDate } from '../../utils/format';

interface LineItemDraft {
  materialName: string;
  quantity: string;
  unit: string;
  unitPrice: string;
}

export default function AddPurchaseModal() {
  const { sectionId: initialSectionId } = useLocalSearchParams<{ sectionId?: string }>();
  const { theme } = useTheme();
  const queryClient = useQueryClient();
  const activeProjectId = useAuthStore((s) => s.activeProjectId);
  const { isOnline, refreshCounts } = useNetworkStore();

  const [sectionId, setSectionId] = useState<string | null>(initialSectionId || null);
  const [purchaseDate, setPurchaseDate] = useState(todayIsoDate());
  const [supplierName, setSupplierName] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [items, setItems] = useState<LineItemDraft[]>([
    { materialName: '', quantity: '1', unit: 'bags', unitPrice: '' },
  ]);
  const [discount, setDiscount] = useState('0');
  const [tax, setTax] = useState('0');
  const [transportation, setTransportation] = useState('0');
  const [loadingUnloading, setLoadingUnloading] = useState('0');
  const [otherCharges, setOtherCharges] = useState('0');
  const [initialAmountPaid, setInitialAmountPaid] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'bank_transfer' | 'cheque'>('bank_transfer');
  const [notes, setNotes] = useState('');
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sectionsQuery = useQuery({
    queryKey: ['sections', activeProjectId, false],
    enabled: Boolean(activeProjectId),
    queryFn: async () => {
      const res = await apiClient.get(API_ENDPOINTS.projects.sections(activeProjectId!));
      return res.data.data as Array<{ _id: string; name: string }>;
    },
  });

  const totals = useMemo(() => {
    const subtotal = items.reduce(
      (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0),
      0
    );
    const total = Math.max(
      0,
      subtotal -
        (Number(discount) || 0) +
        (Number(tax) || 0) +
        (Number(transportation) || 0) +
        (Number(loadingUnloading) || 0) +
        (Number(otherCharges) || 0)
    );
    const paid = Number(initialAmountPaid) || 0;
    const pending = Math.max(0, total - paid);
    return { subtotal, total, paid, pending };
  }, [items, discount, tax, transportation, loadingUnloading, otherCharges, initialAmountPaid]);

  const updateItem = (idx: number, field: keyof LineItemDraft, val: string) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: val } : it)));
  };

  const pickReceipt = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled && res.assets[0]) {
      setReceiptUri(res.assets[0].uri);
    }
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      let receiptAttachmentIds: string[] = [];
      if (receiptUri && isOnline) {
        const form = new FormData();
        form.append('file', {
          uri: receiptUri,
          name: `receipt_${Date.now()}.jpg`,
          type: 'image/jpeg',
        } as unknown as Blob);
        form.append('folder', 'receipts');
        form.append('entityType', 'purchase');
        form.append('photoStage', 'receipt');
        const up = await apiClient.post(
          API_ENDPOINTS.projects.attachmentsUpload(activeProjectId!),
          form,
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        receiptAttachmentIds = [up.data.data.attachment._id];
      }

      const payload = {
        sectionId,
        supplierName: supplierName.trim() || undefined,
        invoiceNumber: invoiceNumber.trim() || undefined,
        purchaseDate: purchaseDate.trim(),
        items: items.map((i) => ({
          materialName: i.materialName.trim(),
          quantity: Number(i.quantity),
          unit: i.unit.trim() || 'units',
          unitPrice: Number(i.unitPrice),
        })),
        discount: Number(discount) || 0,
        tax: Number(tax) || 0,
        transportation: Number(transportation) || 0,
        loadingUnloading: Number(loadingUnloading) || 0,
        otherCharges: Number(otherCharges) || 0,
        initialAmountPaid: Number(initialAmountPaid) || 0,
        paymentMethod,
        notes: notes.trim() || undefined,
        receiptAttachments: receiptAttachmentIds,
        clientGeneratedId: generateClientId('pur'),
      };

      if (!isOnline) {
        await enqueueOfflineOperation(activeProjectId!, 'purchase', payload);
        await refreshCounts();
        return;
      }

      await apiClient.post(API_ENDPOINTS.projects.purchases(activeProjectId!), payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['finance-overview', activeProjectId] });
      await queryClient.invalidateQueries({ queryKey: ['purchases', activeProjectId] });
      await queryClient.invalidateQueries({ queryKey: ['transactions', activeProjectId] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard', activeProjectId] });
      if (sectionId) {
        await queryClient.invalidateQueries({ queryKey: ['section-overview', activeProjectId, sectionId] });
        await queryClient.invalidateQueries({ queryKey: ['section-tabs', activeProjectId, sectionId] });
      }
      router.back();
    },
    onError: (err) => setError(extractApiError(err)),
  });

  const handleSave = () => {
    if (!activeProjectId) return;
    if (items.some((i) => !i.materialName.trim() || Number(i.quantity) <= 0)) {
      setError('Enter material name and positive quantity for every item.');
      return;
    }
    if (totals.paid > totals.total) {
      setError('Initial paid amount cannot exceed total purchase value.');
      return;
    }
    setError(null);
    submitMutation.mutate();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ModalHeader
        title="Add Material Purchase"
        subtitle="Supports multi-item bills & partial payments"
        onClose={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {error ? (
          <BodyText style={{ color: theme.colors.error, marginBottom: 10 }}>{error}</BodyText>
        ) : null}

        <SubtitleText small style={{ marginBottom: 6 }}>
          Associated Section
        </SubtitleText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              onPress={() => setSectionId(null)}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    sectionId === null ? theme.colors.primary : theme.colors.secondaryBackground,
                },
              ]}
            >
              <BodyText
                variant="caption"
                style={{
                  color: sectionId === null ? theme.colors.onPrimary : theme.colors.textSecondary,
                }}
              >
                General
              </BodyText>
            </Pressable>
            {(sectionsQuery.data ?? []).map((sec) => (
              <Pressable
                key={sec._id}
                onPress={() => setSectionId(sec._id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      sectionId === sec._id
                        ? theme.colors.primary
                        : theme.colors.secondaryBackground,
                  },
                ]}
              >
                <BodyText
                  variant="caption"
                  style={{
                    color:
                      sectionId === sec._id ? theme.colors.onPrimary : theme.colors.textSecondary,
                  }}
                >
                  {sec.name}
                </BodyText>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        <FormField label="Purchase Date (YYYY-MM-DD) *" value={purchaseDate} onChangeText={setPurchaseDate} />
        <FormField label="Supplier Name" placeholder="e.g. Sri Lakshmi Traders" value={supplierName} onChangeText={setSupplierName} />
        <FormField label="Invoice Number" placeholder="INV-001" value={invoiceNumber} onChangeText={setInvoiceNumber} />

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <TitleText variant="cardTitle">Materials</TitleText>
          <AppButton
            title="+ Add Item"
            variant="outline"
            onPress={() =>
              setItems((prev) => [
                ...prev,
                { materialName: '', quantity: '1', unit: 'units', unitPrice: '' },
              ])
            }
            style={{ minHeight: 36, paddingHorizontal: 12 }}
          />
        </View>

        {items.map((item, idx) => (
          <AppCard key={idx} style={{ marginBottom: 10 }}>
            <FormField
              label={`Material #${idx + 1} *`}
              placeholder="e.g. OPC 53 Cement, TMT Steel 12mm"
              value={item.materialName}
              onChangeText={(v) => updateItem(idx, 'materialName', v)}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <FormField
                label="Qty"
                keyboardType="numeric"
                value={item.quantity}
                onChangeText={(v) => updateItem(idx, 'quantity', v)}
                style={{ flex: 1 }}
              />
              <FormField
                label="Unit"
                value={item.unit}
                onChangeText={(v) => updateItem(idx, 'unit', v)}
                style={{ flex: 1 }}
              />
              <FormField
                label="Unit Price"
                keyboardType="numeric"
                value={item.unitPrice}
                onChangeText={(v) => updateItem(idx, 'unitPrice', v)}
                style={{ flex: 1.2 }}
              />
            </View>
          </AppCard>
        ))}

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <FormField label="Discount" keyboardType="numeric" value={discount} onChangeText={setDiscount} style={{ flex: 1 }} />
          <FormField label="Tax" keyboardType="numeric" value={tax} onChangeText={setTax} style={{ flex: 1 }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <FormField label="Transport" keyboardType="numeric" value={transportation} onChangeText={setTransportation} style={{ flex: 1 }} />
          <FormField label="Loading" keyboardType="numeric" value={loadingUnloading} onChangeText={setLoadingUnloading} style={{ flex: 1 }} />
        </View>
        <FormField label="Other Charges" keyboardType="numeric" value={otherCharges} onChangeText={setOtherCharges} />

        <AppCard style={{ marginBottom: 12, backgroundColor: theme.colors.secondaryBackground }}>
          <BodyText variant="bodyStrong">Total Purchase: {formatCurrency(totals.total)}</BodyText>
          <BodyText variant="caption" muted>
            Pending after initial payment: {formatCurrency(totals.pending)}
          </BodyText>
        </AppCard>

        <FormField
          label="Initial Amount Paid"
          keyboardType="numeric"
          value={initialAmountPaid}
          onChangeText={setInitialAmountPaid}
        />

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

        <AppButton
          title={receiptUri ? 'Receipt Selected ✓' : '+ Attach Receipt Image'}
          variant="outline"
          onPress={() => void pickReceipt()}
          style={{ marginBottom: 12 }}
        />

        <FormField label="Notes" multiline value={notes} onChangeText={setNotes} />

        <AppButton
          title={isOnline ? 'Save Purchase' : 'Save Purchase Offline'}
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
