import TransactionItem from '@/components/TransactionItem';
import { useSettings } from '@/context/SettingsContext';
import CategoryService from '@/services/CategoryService';
import TransactionService from '@/services/TransactionService';
import { Category, Transaction } from '@/types';
import { formatLocalDate, parseLocalDate } from '@/utils/date';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Platform, Pressable, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { ActivityIndicator, Button, Checkbox, IconButton, Searchbar, Text } from 'react-native-paper';

export default function HistoryScreen() {
    const { t } = useTranslation();
    const router = useRouter();
    const { categoryId, startDate: paramStartDate, endDate: paramEndDate } = useLocalSearchParams();
    const { language } = useSettings();
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);

    // Search Query State
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
    const requestIdRef = useRef(0);

    useEffect(() => {
        if (!searchQuery.trim()) {
            setDebouncedSearchQuery('');
            return;
        }
        const timer = setTimeout(() => {
            setDebouncedSearchQuery(searchQuery);
        }, 200);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    // Active Filter State
    const [visible, setVisible] = useState(false);
    const [startDate, setStartDate] = useState(typeof paramStartDate === 'string' ? paramStartDate : '');
    const [endDate, setEndDate] = useState(typeof paramEndDate === 'string' ? paramEndDate : '');
    const [type, setType] = useState('all');
    const [paymentMethod, setPaymentMethod] = useState('all');
    const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>(() => {
        const raw = Array.isArray(categoryId) ? categoryId[0] : categoryId;
        const parsed = raw ? Number(raw) : NaN;
        return Number.isFinite(parsed) && parsed > 0 ? [parsed] : [];
    });

    // Draft Filter State inside Modal
    const [draftStartDate, setDraftStartDate] = useState(startDate);
    const [draftEndDate, setDraftEndDate] = useState(endDate);
    const [draftType, setDraftType] = useState(type);
    const [draftPaymentMethod, setDraftPaymentMethod] = useState(paymentMethod);
    const [draftCategoryIds, setDraftCategoryIds] = useState<number[]>(selectedCategoryIds);

    const [showStartPicker, setShowStartPicker] = useState(false);
    const [showEndPicker, setShowEndPicker] = useState(false);

    const loadCategories = React.useCallback(async () => {
        try {
            const data = await CategoryService.getAllCategories();
            setCategories(data);
        } catch (error) {
            console.error(error);
        }
    }, []);

    const loadTransactions = React.useCallback(async () => {
        const currentRequestId = ++requestIdRef.current;
        setLoading(true);
        try {
            const filters: {
                startDate?: string;
                endDate?: string;
                type?: string;
                categoryIds?: number[];
                paymentMethod?: string;
                keyword?: string;
                limit?: number;
            } = {};
            if (startDate) filters.startDate = startDate;
            if (endDate) filters.endDate = endDate;
            if (type !== 'all') filters.type = type;
            if (type !== 'transfer' && type !== 'loan' && type !== 'repayment' && type !== 'borrow' && type !== 'debt_repayment' && selectedCategoryIds.length > 0) {
                filters.categoryIds = selectedCategoryIds;
            }
            if (paymentMethod !== 'all') filters.paymentMethod = paymentMethod;
            if (debouncedSearchQuery.trim()) filters.keyword = debouncedSearchQuery.trim();
            filters.limit = 100;

            const data = await TransactionService.searchTransactions(filters);
            if (currentRequestId === requestIdRef.current) {
                setTransactions(data);
            }
        } catch (error) {
            console.error(error);
        } finally {
            if (currentRequestId === requestIdRef.current) {
                setLoading(false);
            }
        }
    }, [startDate, endDate, type, selectedCategoryIds, paymentMethod, debouncedSearchQuery]);

    useFocusEffect(
        React.useCallback(() => {
            loadCategories();
        }, [loadCategories])
    );

    useFocusEffect(
        React.useCallback(() => {
            loadTransactions();
        }, [loadTransactions])
    );

    const openFilterModal = () => {
        setDraftStartDate(startDate);
        setDraftEndDate(endDate);
        setDraftType(type);
        setDraftPaymentMethod(paymentMethod);
        setDraftCategoryIds(selectedCategoryIds);
        setShowStartPicker(false);
        setShowEndPicker(false);
        setVisible(true);
    };

    const closeFilterModal = () => {
        setShowStartPicker(false);
        setShowEndPicker(false);
        setVisible(false);
    };

    const resetFilters = () => {
        setSearchQuery('');
        setDebouncedSearchQuery('');
        setStartDate('');
        setEndDate('');
        setType('all');
        setPaymentMethod('all');
        setSelectedCategoryIds([]);
        setDraftStartDate('');
        setDraftEndDate('');
        setDraftType('all');
        setDraftPaymentMethod('all');
        setDraftCategoryIds([]);
        closeFilterModal();
    };

    const applyFilters = () => {
        setStartDate(draftStartDate);
        setEndDate(draftEndDate);
        setType(draftType);
        setPaymentMethod(draftPaymentMethod);
        const hideCategory = draftType === 'transfer' || draftType === 'loan' || draftType === 'repayment' || draftType === 'borrow' || draftType === 'debt_repayment';
        setSelectedCategoryIds(hideCategory ? [] : draftCategoryIds);
        closeFilterModal();
    };

    const handleDraftTypeChange = (nextType: string) => {
        setDraftType(nextType);
        if (nextType === 'transfer' || nextType === 'loan' || nextType === 'repayment' || nextType === 'borrow' || nextType === 'debt_repayment') {
            setDraftCategoryIds([]);
        } else if (nextType === 'income' || nextType === 'expense') {
            const validIds = new Set(categories.filter((c) => c.type === nextType).map((c) => c.id));
            setDraftCategoryIds((prev) => prev.filter((id) => validIds.has(id)));
        }
    };

    const toggleCategory = (id: number) => {
        setDraftCategoryIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const displayedCategories = useMemo(() => {
        if (draftType === 'income' || draftType === 'expense') {
            return categories.filter((c) => c.type === draftType);
        }
        return categories;
    }, [categories, draftType]);

    const hasActiveFilters =
        Boolean(startDate) ||
        Boolean(endDate) ||
        type !== 'all' ||
        paymentMethod !== 'all' ||
        selectedCategoryIds.length > 0;

    const formatDate = (isoDate: string) => {
        if (!isoDate) return '';
        const [year, month, day] = isoDate.split('-');
        if (language === 'vi') {
            return `${day}/${month}/${year}`;
        } else {
            return `${month}/${day}/${year}`;
        }
    };

    const onStartDateChange = (_event: any, selectedDate?: Date) => {
        setShowStartPicker(Platform.OS === 'ios');
        if (selectedDate) {
            setDraftStartDate(formatLocalDate(selectedDate));
        }
    };

    const onEndDateChange = (_event: any, selectedDate?: Date) => {
        setShowEndPicker(Platform.OS === 'ios');
        if (selectedDate) {
            setDraftEndDate(formatLocalDate(selectedDate));
        }
    };

    const typeOptions = [
        { value: 'all', label: t('all') },
        { value: 'income', label: t('income') },
        { value: 'expense', label: t('expense') },
        { value: 'transfer', label: t('transfer') },
        { value: 'loan', label: t('loan') },
        { value: 'repayment', label: t('repayment') },
        { value: 'borrow', label: t('borrow') },
        { value: 'debt_repayment', label: t('debt_repayment') },
    ];

    const paymentMethodOptions = [
        { value: 'all', label: t('all') },
        { value: 'cash', label: t('cash') },
        { value: 'e-wallet', label: t('e_wallet') },
        { value: 'credit_card', label: t('credit_card') },
    ];

    return (
        <View style={styles.container}>
            <Stack.Screen
                options={{
                    title: t('transaction_history'),
                    headerRight: () => (
                        <IconButton
                            icon="filter-variant"
                            iconColor={hasActiveFilters ? '#6200ee' : undefined}
                            onPress={openFilterModal}
                        />
                    ),
                }}
            />

            <Searchbar
                placeholder={t('search_note_placeholder')}
                onChangeText={setSearchQuery}
                value={searchQuery}
                style={styles.searchbar}
                inputStyle={styles.searchInput}
            />

            <View style={styles.listWrapper}>
                <FlatList
                    data={transactions}
                    keyExtractor={(item) => item.id.toString()}
                    renderItem={({ item }) => (
                        <TransactionItem
                            transaction={item}
                            onPress={() => router.push(`/add-transaction?id=${item.id}`)}
                        />
                    )}
                    contentContainerStyle={styles.list}
                    keyboardShouldPersistTaps="handled"
                    ListEmptyComponent={
                        !loading ? (
                            <View style={styles.centerContainer}>
                                <Text style={styles.emptyText}>
                                    {Boolean(debouncedSearchQuery.trim()) || hasActiveFilters
                                        ? t('no_matching_transactions')
                                        : t('no_transactions')}
                                </Text>
                            </View>
                        ) : undefined
                    }
                />

                {loading && (
                    <View style={[styles.centerContainer, StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.5)' }]}>
                        <ActivityIndicator size="large" color="#6200ee" />
                    </View>
                )}
            </View>

            <Modal
                visible={visible}
                transparent
                animationType="fade"
                statusBarTranslucent
                onRequestClose={closeFilterModal}
            >
                <View style={styles.overlay}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={closeFilterModal} />
                    <View style={styles.modalContainer}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t('filters')}</Text>
                            <IconButton icon="close" size={20} onPress={closeFilterModal} style={styles.closeIcon} />
                        </View>

                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.modalBody}
                            keyboardShouldPersistTaps="handled"
                        >
                            <Text style={styles.label}>{t('date_range')}</Text>
                            <View style={styles.row}>
                                <TouchableOpacity
                                    style={[styles.dateButton, { marginRight: 8 }]}
                                    onPress={() => setShowStartPicker(true)}
                                    activeOpacity={0.7}
                                >
                                    <View style={styles.dateTextWrapper}>
                                        <Text style={styles.dateCaption}>{t('start_date')}</Text>
                                        <Text style={[styles.dateValue, !draftStartDate && styles.datePlaceholder]} numberOfLines={1}>
                                            {draftStartDate ? formatDate(draftStartDate) : '---'}
                                        </Text>
                                    </View>
                                    {draftStartDate ? (
                                        <TouchableOpacity
                                            onPress={(e) => {
                                                e.stopPropagation();
                                                setDraftStartDate('');
                                            }}
                                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                        >
                                            <MaterialCommunityIcons name="close-circle" size={18} color="#9E9E9E" />
                                        </TouchableOpacity>
                                    ) : (
                                        <MaterialCommunityIcons name="calendar" size={18} color="#757575" />
                                    )}
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.dateButton}
                                    onPress={() => setShowEndPicker(true)}
                                    activeOpacity={0.7}
                                >
                                    <View style={styles.dateTextWrapper}>
                                        <Text style={styles.dateCaption}>{t('end_date')}</Text>
                                        <Text style={[styles.dateValue, !draftEndDate && styles.datePlaceholder]} numberOfLines={1}>
                                            {draftEndDate ? formatDate(draftEndDate) : '---'}
                                        </Text>
                                    </View>
                                    {draftEndDate ? (
                                        <TouchableOpacity
                                            onPress={(e) => {
                                                e.stopPropagation();
                                                setDraftEndDate('');
                                            }}
                                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                        >
                                            <MaterialCommunityIcons name="close-circle" size={18} color="#9E9E9E" />
                                        </TouchableOpacity>
                                    ) : (
                                        <MaterialCommunityIcons name="calendar" size={18} color="#757575" />
                                    )}
                                </TouchableOpacity>
                            </View>

                            {showStartPicker && (
                                <DateTimePicker
                                    value={draftStartDate ? parseLocalDate(draftStartDate) : new Date()}
                                    mode="date"
                                    display="default"
                                    onChange={onStartDateChange}
                                />
                            )}

                            {showEndPicker && (
                                <DateTimePicker
                                    value={draftEndDate ? parseLocalDate(draftEndDate) : new Date()}
                                    mode="date"
                                    display="default"
                                    onChange={onEndDateChange}
                                />
                            )}

                            <Text style={styles.label}>{t('all_types')}</Text>
                            <View style={styles.chipGroup}>
                                {typeOptions.map((opt) => {
                                    const isSelected = draftType === opt.value;
                                    return (
                                        <TouchableOpacity
                                            key={opt.value}
                                            style={[styles.chipButton, isSelected && styles.chipButtonSelected]}
                                            onPress={() => handleDraftTypeChange(opt.value)}
                                            activeOpacity={0.7}
                                        >
                                            <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                                                {opt.label}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>

                            {draftType !== 'transfer' && draftType !== 'loan' && draftType !== 'repayment' && draftType !== 'borrow' && draftType !== 'debt_repayment' && (
                                <View style={styles.categorySection}>
                                    <View style={styles.categoryHeader}>
                                        <Text style={[styles.label, { marginBottom: 0 }]}>{t('category')}</Text>
                                        <View style={styles.categoryHeaderRight}>
                                            <Text style={styles.categoryCountText}>
                                                {draftCategoryIds.length === 0
                                                    ? t('all')
                                                    : t('selected_count', { count: draftCategoryIds.length })}
                                            </Text>
                                            {draftCategoryIds.length > 0 && (
                                                <TouchableOpacity onPress={() => setDraftCategoryIds([])}>
                                                    <Text style={styles.clearLink}>{t('clear_selection')}</Text>
                                                </TouchableOpacity>
                                            )}
                                        </View>
                                    </View>

                                    <View style={styles.categoryListBox}>
                                        {displayedCategories.length > 0 ? (
                                            <ScrollView
                                                nestedScrollEnabled
                                                showsVerticalScrollIndicator
                                                style={styles.categoryScroll}
                                            >
                                                {displayedCategories.map((cat, index) => {
                                                    const checked = draftCategoryIds.includes(cat.id);
                                                    const isLast = index === displayedCategories.length - 1;
                                                    return (
                                                        <TouchableOpacity
                                                            key={cat.id}
                                                            style={[
                                                                styles.categoryRow,
                                                                !isLast && styles.categoryRowBorder,
                                                                checked && styles.categoryRowSelected,
                                                            ]}
                                                            onPress={() => toggleCategory(cat.id)}
                                                            activeOpacity={0.7}
                                                        >
                                                            <View pointerEvents="none">
                                                                <Checkbox.Android
                                                                    status={checked ? 'checked' : 'unchecked'}
                                                                    color="#6200ee"
                                                                />
                                                            </View>
                                                            <View
                                                                style={[
                                                                    styles.categoryIconBadge,
                                                                    { backgroundColor: (cat.color || '#6200ee') + '20' },
                                                                ]}
                                                            >
                                                                <MaterialCommunityIcons
                                                                    name={(cat.icon as any) || 'help-circle'}
                                                                    size={16}
                                                                    color={cat.color || '#6200ee'}
                                                                />
                                                            </View>
                                                            <Text style={styles.categoryName} numberOfLines={1}>
                                                                {cat.name}
                                                            </Text>
                                                            {draftType === 'all' && (
                                                                <Text
                                                                    style={[
                                                                        styles.typeTag,
                                                                        cat.type === 'income' ? styles.typeIncome : styles.typeExpense,
                                                                    ]}
                                                                >
                                                                    {cat.type === 'income' ? t('income_tag') : t('expense_tag')}
                                                                </Text>
                                                            )}
                                                        </TouchableOpacity>
                                                    );
                                                })}
                                            </ScrollView>
                                        ) : (
                                            <Text style={styles.emptyCategoryText}>{t('no_categories')}</Text>
                                        )}
                                    </View>
                                </View>
                            )}

                            <Text style={styles.label}>{t('filter_payment_method')}</Text>
                            <View style={styles.chipGroup}>
                                {paymentMethodOptions.map((opt) => {
                                    const isSelected = draftPaymentMethod === opt.value;
                                    return (
                                        <TouchableOpacity
                                            key={opt.value}
                                            style={[styles.chipButton, isSelected && styles.chipButtonSelected]}
                                            onPress={() => setDraftPaymentMethod(opt.value)}
                                            activeOpacity={0.7}
                                        >
                                            <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                                                {opt.label}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </ScrollView>

                        <View style={styles.buttonRow}>
                            <Button onPress={resetFilters} style={styles.button}>
                                {t('reset')}
                            </Button>
                            <Button mode="contained" onPress={applyFilters} style={styles.button}>
                                {t('apply')}
                            </Button>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f5f5f5',
    },
    searchbar: {
        marginHorizontal: 16,
        marginTop: 12,
        marginBottom: 4,
        elevation: 2,
        backgroundColor: '#fff',
        borderRadius: 10,
    },
    searchInput: {
        fontSize: 15,
    },
    listWrapper: {
        flex: 1,
    },
    list: {
        padding: 16,
        flexGrow: 1,
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    emptyText: {
        color: '#757575',
        fontSize: 16,
    },
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 16,
    },
    modalContainer: {
        width: '100%',
        maxWidth: 460,
        maxHeight: '85%',
        backgroundColor: '#fff',
        borderRadius: 16,
        overflow: 'hidden',
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 14,
        paddingBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#F0F0F0',
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#212121',
    },
    closeIcon: {
        margin: 0,
    },
    modalBody: {
        paddingHorizontal: 20,
        paddingTop: 14,
        paddingBottom: 8,
    },
    label: {
        marginBottom: 8,
        fontSize: 14,
        fontWeight: '600',
        color: '#424242',
    },
    row: {
        flexDirection: 'row',
        marginBottom: 16,
    },
    dateButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderColor: '#BDBDBD',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: '#fff',
    },
    dateTextWrapper: {
        flex: 1,
        marginRight: 6,
    },
    dateCaption: {
        fontSize: 11,
        color: '#757575',
        marginBottom: 2,
    },
    dateValue: {
        fontSize: 14,
        color: '#212121',
        fontWeight: '500',
    },
    datePlaceholder: {
        color: '#9E9E9E',
        fontWeight: 'normal',
    },
    chipGroup: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 16,
    },
    chipButton: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#E0E0E0',
        backgroundColor: '#fff',
    },
    chipButtonSelected: {
        borderColor: '#6200ee',
        backgroundColor: '#EDE7F6',
    },
    chipText: {
        fontSize: 13,
        color: '#424242',
        fontWeight: '500',
    },
    chipTextSelected: {
        color: '#6200ee',
        fontWeight: '600',
    },
    categorySection: {
        marginBottom: 16,
    },
    categoryHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    categoryHeaderRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    categoryCountText: {
        fontSize: 12,
        color: '#757575',
    },
    clearLink: {
        fontSize: 12,
        color: '#6200ee',
        fontWeight: '600',
    },
    categoryListBox: {
        borderWidth: 1,
        borderColor: '#E0E0E0',
        borderRadius: 10,
        backgroundColor: '#FAFAFA',
        maxHeight: 200,
        overflow: 'hidden',
    },
    categoryScroll: {
        maxHeight: 200,
    },
    categoryRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 6,
        paddingRight: 12,
        paddingLeft: 4,
    },
    categoryRowBorder: {
        borderBottomWidth: 1,
        borderBottomColor: '#EEEEEE',
    },
    categoryRowSelected: {
        backgroundColor: '#F3E5F5',
    },
    categoryIconBadge: {
        width: 28,
        height: 28,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    categoryName: {
        flex: 1,
        fontSize: 14,
        color: '#212121',
        marginRight: 8,
    },
    typeTag: {
        fontSize: 11,
        fontWeight: '600',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    typeIncome: {
        backgroundColor: '#e8f5e9',
        color: '#4CAF50',
    },
    typeExpense: {
        backgroundColor: '#ffebee',
        color: '#F44336',
    },
    emptyCategoryText: {
        textAlign: 'center',
        padding: 16,
        fontSize: 13,
        color: '#9E9E9E',
    },
    buttonRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: '#F0F0F0',
        backgroundColor: '#fff',
    },
    button: {
        marginLeft: 8,
    },
});
