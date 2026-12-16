import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from 'react-native-paper';

import { useSettings } from '@/context/SettingsContext';
import { Transaction } from '@/types';
import { useTranslation } from 'react-i18next';

interface TransactionItemProps {
    transaction: Transaction;
    onPress: () => void;
}

const TransactionItem = ({ transaction, onPress }: TransactionItemProps) => {
    const isIncome = transaction.type === 'income';
    const isTransfer = transaction.type === 'transfer';
    const isLoan = transaction.type === 'loan';
    const isRepayment = transaction.type === 'repayment';
    const isBorrow = transaction.type === 'borrow';
    const isDebtRepayment = transaction.type === 'debt_repayment';
    const { formatMoney, language } = useSettings();
    const { t } = useTranslation();

    const iconName = isTransfer
        ? 'swap-horizontal'
        : isLoan
            ? 'hand-coin-outline'
            : isRepayment
                ? 'cash-plus'
                : isBorrow
                    ? 'bank-transfer-in'
                    : isDebtRepayment
                        ? 'bank-transfer-out'
                        : (transaction.category_icon as any);

    const accentColor = isTransfer
        ? '#2196F3'
        : isLoan
            ? '#FF9800'
            : isRepayment
                ? '#009688'
                : isBorrow
                    ? '#5E35B1'
                    : isDebtRepayment
                        ? '#D84315'
                        : transaction.category_color || '#6200ee';

    const titleText = isTransfer
        ? t('transfer')
        : isLoan
            ? t('loan')
            : isRepayment
                ? t('repayment')
                : isBorrow
                    ? t('borrow')
                    : isDebtRepayment
                        ? t('debt_repayment')
                        : transaction.category_name;

    const amountColor = isTransfer
        ? '#2196F3'
        : isLoan
            ? '#FF9800'
            : isRepayment
                ? '#009688'
                : isBorrow
                    ? '#5E35B1'
                    : isDebtRepayment
                        ? '#D84315'
                        : isIncome
                            ? '#4CAF50'
                            : '#F44336';

    const amountPrefix = isTransfer ? '' : isIncome || isRepayment || isBorrow ? '+' : '-';

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        });
    };

    return (
        <TouchableOpacity
            style={styles.container}
            onPress={onPress}
            activeOpacity={0.7}
        >
            <View style={styles.leftSection}>
                <View
                    style={[
                        styles.iconContainer,
                        { backgroundColor: accentColor + '20' }
                    ]}
                >
                    <MaterialCommunityIcons
                        name={iconName}
                        size={24}
                        color={accentColor}
                    />
                </View>

                <View style={styles.infoContainer}>
                    <Text style={styles.categoryName}>
                        {titleText}
                    </Text>
                    <View style={styles.row}>
                        <MaterialCommunityIcons
                            name={
                                transaction.payment_method === 'cash'
                                    ? 'cash'
                                    : transaction.payment_method === 'credit_card'
                                        ? 'credit-card-outline'
                                        : 'wallet-outline'
                            }
                            size={12}
                            color="#757575"
                            style={{ marginRight: 4 }}
                        />
                        <Text style={styles.date}>{formatDate(transaction.date)}</Text>
                    </View>
                    {transaction.note ? (
                        <Text style={styles.note} numberOfLines={1}>{transaction.note}</Text>
                    ) : null}
                </View>
            </View>

            <View style={styles.rightSection}>
                <Text
                    style={[
                        styles.amount,
                        { color: amountColor }
                    ]}
                >
                    {amountPrefix}{formatMoney(transaction.amount)}
                </Text>
                <View style={styles.balanceContainer}>
                    <Text style={styles.balanceText}>
                        C: {formatMoney(transaction.balance_cash || 0)}
                    </Text>
                    <Text style={styles.balanceText}>
                        W: {formatMoney(transaction.balance_e_wallet || 0)}
                    </Text>
                </View>
            </View>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#fff',
        padding: 16,
        marginHorizontal: 16,
        marginVertical: 4,
        borderRadius: 12,
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
    },
    leftSection: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    iconContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    infoContainer: {
        flex: 1,
    },
    categoryName: {
        fontSize: 16,
        fontWeight: '600',
        color: '#212121',
        marginBottom: 2,
    },
    date: {
        fontSize: 13,
        color: '#757575',
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 2,
    },
    note: {
        fontSize: 12,
        color: '#9E9E9E',
        fontStyle: 'italic',
    },
    rightSection: {
        alignItems: 'flex-end',
        marginLeft: 12,
    },
    amount: {
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    balanceContainer: {
        alignItems: 'flex-end',
    },
    balanceText: {
        fontSize: 10,
        color: '#9E9E9E',
    }
});

export default React.memo(TransactionItem);
