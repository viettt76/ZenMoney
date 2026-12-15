import { useSettings } from '@/context/SettingsContext';
import TransactionService from '@/services/TransactionService';
import { Transaction } from '@/types';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, StyleSheet, TouchableOpacity, View } from 'react-native';
import { ActivityIndicator, Button, Checkbox, Text } from 'react-native-paper';

export default function SettleCreditCardScreen() {
    const router = useRouter();
    const { t } = useTranslation();
    const { formatMoney, language } = useSettings();

    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const loadTransactions = useCallback(async () => {
        setLoading(true);
        try {
            const data = await TransactionService.getCreditCardTransactions();
            setTransactions(data);
            setSelectedIds((prev) => prev.filter((id) => data.some((tx) => tx.id === id)));
        } catch (error) {
            console.error('Error loading credit card transactions:', error);
            Alert.alert(t('error'), t('error_load'));
        } finally {
            setLoading(false);
        }
    }, [t]);

    useFocusEffect(
        useCallback(() => {
            loadTransactions();
        }, [loadTransactions])
    );

    const toggleSelection = (id: number) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const allSelected = transactions.length > 0 && selectedIds.length === transactions.length;

    const toggleSelectAll = () => {
        if (allSelected) {
            setSelectedIds([]);
        } else {
            setSelectedIds(transactions.map((tx) => tx.id));
        }
    };

    const selectedTotal = useMemo(() => {
        const selectedSet = new Set(selectedIds);
        return transactions
            .filter((tx) => selectedSet.has(tx.id))
            .reduce((sum, tx) => sum + tx.amount, 0);
    }, [transactions, selectedIds]);

    const handleSettle = async () => {
        if (selectedIds.length === 0 || submitting) return;
        setSubmitting(true);
        try {
            await TransactionService.settleCreditCardTransactions(selectedIds);
            Alert.alert(
                t('success'),
                t('settle_success', { count: selectedIds.length }),
                [{ text: t('ok'), onPress: () => router.back() }]
            );
        } catch (error) {
            console.error('Error settling credit card transactions:', error);
            Alert.alert(t('error'), t('error_save'));
        } finally {
            setSubmitting(false);
        }
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        });
    };

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ title: t('settle_credit_card_title') }} />

            <View style={styles.headerCard}>
                <Text style={styles.descText}>{t('settle_credit_card_desc')}</Text>
                {transactions.length > 0 && (
                    <View style={styles.selectAllRow}>
                        <Text style={styles.countText}>
                            {selectedIds.length}/{transactions.length}
                        </Text>
                        <Button mode="text" compact onPress={toggleSelectAll}>
                            {allSelected ? t('deselect_all') : t('select_all')}
                        </Button>
                    </View>
                )}
            </View>

            {loading ? (
                <View style={styles.centerContainer}>
                    <ActivityIndicator size="large" color="#6200ee" />
                </View>
            ) : (
                <FlatList
                    data={transactions}
                    keyExtractor={(item) => item.id.toString()}
                    contentContainerStyle={styles.listContent}
                    renderItem={({ item }) => {
                        const isSelected = selectedIds.includes(item.id);
                        return (
                            <TouchableOpacity
                                style={[styles.itemCard, isSelected && styles.itemCardSelected]}
                                onPress={() => toggleSelection(item.id)}
                                activeOpacity={0.7}
                            >
                                <Checkbox
                                    status={isSelected ? 'checked' : 'unchecked'}
                                    onPress={() => toggleSelection(item.id)}
                                />
                                <View
                                    style={[
                                        styles.iconContainer,
                                        { backgroundColor: (item.category_color || '#6200ee') + '20' },
                                    ]}
                                >
                                    <MaterialCommunityIcons
                                        name={(item.category_icon as any) || 'credit-card-outline'}
                                        size={22}
                                        color={item.category_color || '#6200ee'}
                                    />
                                </View>
                                <View style={styles.itemInfo}>
                                    <Text style={styles.categoryName}>{item.category_name || t('credit_card')}</Text>
                                    <Text style={styles.dateText}>{formatDate(item.date)}</Text>
                                    {item.note ? (
                                        <Text style={styles.noteText} numberOfLines={1}>
                                            {item.note}
                                        </Text>
                                    ) : null}
                                </View>
                                <Text style={styles.amountText}>-{formatMoney(item.amount)}</Text>
                            </TouchableOpacity>
                        );
                    }}
                    ListEmptyComponent={
                        <View style={styles.centerContainer}>
                            <MaterialCommunityIcons name="credit-card-check-outline" size={48} color="#BDBDBD" />
                            <Text style={styles.emptyText}>{t('no_credit_card_transactions')}</Text>
                        </View>
                    }
                />
            )}

            {transactions.length > 0 && (
                <View style={styles.footer}>
                    <View>
                        <Text style={styles.footerLabel}>{t('selected_total')}</Text>
                        <Text style={styles.footerAmount}>{formatMoney(selectedTotal)}</Text>
                    </View>
                    <Button
                        mode="contained"
                        onPress={handleSettle}
                        disabled={selectedIds.length === 0 || submitting}
                        loading={submitting}
                    >
                        {t('confirm_settle')}
                    </Button>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F5F5F5',
    },
    headerCard: {
        backgroundColor: '#fff',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#E0E0E0',
    },
    descText: {
        fontSize: 13,
        color: '#616161',
    },
    selectAllRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 10,
    },
    countText: {
        fontSize: 13,
        color: '#616161',
        fontWeight: '500',
    },
    listContent: {
        padding: 12,
        paddingBottom: 24,
        flexGrow: 1,
    },
    itemCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        padding: 12,
        marginBottom: 8,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'transparent',
    },
    itemCardSelected: {
        borderColor: '#6200ee',
        backgroundColor: '#F3E5F5',
    },
    iconContainer: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        marginHorizontal: 8,
    },
    itemInfo: {
        flex: 1,
    },
    categoryName: {
        fontSize: 15,
        fontWeight: '600',
        color: '#212121',
    },
    dateText: {
        fontSize: 12,
        color: '#757575',
        marginTop: 2,
    },
    noteText: {
        fontSize: 12,
        color: '#9E9E9E',
        fontStyle: 'italic',
        marginTop: 2,
    },
    amountText: {
        fontSize: 15,
        fontWeight: 'bold',
        color: '#F44336',
        marginLeft: 8,
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 32,
    },
    emptyText: {
        fontSize: 15,
        color: '#9E9E9E',
        marginTop: 12,
        textAlign: 'center',
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#fff',
        padding: 16,
        borderTopWidth: 1,
        borderTopColor: '#E0E0E0',
    },
    footerLabel: {
        fontSize: 12,
        color: '#757575',
    },
    footerAmount: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#6200ee',
    },
});
