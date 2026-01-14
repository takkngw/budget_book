import ExcelJS from 'exceljs';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Buffer } from 'buffer';
import type { BudgetBookData, Transaction, Account, Subscription, Category } from '../types';
import { BudgetUtils } from '../utils/budgetUtils';
import { ShortcutService } from './ShortcutService';


const FILE_NAME = 'budget_book_data.xlsx';

class ExcelService {
    /**
     * 新しい家計簿ファイルを作成して保存する
     */
    async createNewFile(): Promise<void> {
        const workbook = new ExcelJS.Workbook();

        // Transactions Sheet
        const transactionsSheet = workbook.addWorksheet('Transactions');
        transactionsSheet.columns = [
            { header: 'ID', key: 'id', width: 36 },
            { header: 'Date', key: 'date', width: 15 },
            { header: 'Type', key: 'type', width: 10 },
            { header: 'Category', key: 'category', width: 20 },
            { header: 'Amount', key: 'amount', width: 15 },
            { header: 'AccountID', key: 'accountId', width: 36 },
            { header: 'Memo', key: 'memo', width: 30 },
            { header: 'CreatedAt', key: 'createdAt', width: 25 },
            { header: 'ToAccountID', key: 'toAccountId', width: 36 }, // Added
        ];

        // Accounts Sheet
        const accountsSheet = workbook.addWorksheet('Accounts');
        accountsSheet.columns = [
            { header: 'ID', key: 'id', width: 36 },
            { header: 'Name', key: 'name', width: 20 },
            { header: 'Type', key: 'type', width: 15 },
            { header: 'Balance', key: 'balance', width: 15 },
            { header: 'ClosingDay', key: 'closingDay', width: 10 },
            { header: 'PaymentDay', key: 'paymentDay', width: 10 },
            { header: 'LinkedBankId', key: 'linkedBankAccountId', width: 36 },
            { header: 'PaymentDayShift', key: 'paymentDayShift', width: 15 },
        ];

        // Subscriptions Sheet
        const subsSheet = workbook.addWorksheet('Subscriptions');
        subsSheet.columns = [
            { header: 'ID', key: 'id', width: 36 },
            { header: 'Name', key: 'name', width: 20 },
            { header: 'Amount', key: 'amount', width: 15 },
            { header: 'CategoryId', key: 'categoryId', width: 20 },
            { header: 'AccountId', key: 'accountId', width: 36 },
            { header: 'PaymentDay', key: 'paymentDay', width: 10 },
            { header: 'IsActive', key: 'isActive', width: 10 },
        ];

        // Categories Sheet
        const catsSheet = workbook.addWorksheet('Categories');
        catsSheet.columns = [
            { header: 'ID', key: 'id', width: 36 },
            { header: 'Name', key: 'name', width: 20 },
            { header: 'Icon', key: 'icon', width: 20 },
            { header: 'Color', key: 'color', width: 15 },
            { header: 'Type', key: 'type', width: 15 },
        ];

        // Add Initial Categories
        const initialCategories = BudgetUtils.getInitialCategories();
        initialCategories.forEach(c => catsSheet.addRow(c));

        await this.saveWorkbook(workbook);
    }

    /**
     * ローカルストレージからファイルを読み込み、データオブジェクトとして返す
     */
    async loadFile(): Promise<BudgetBookData | null> {
        try {
            // 1. Read file from Filesystem as Base64
            const file = await Filesystem.readFile({
                path: FILE_NAME,
                directory: Directory.Documents,
            });

            // 2. Load into ExcelJS
            const workbook = new ExcelJS.Workbook();
            const buffer = Buffer.from(file.data as string, 'base64');
            await workbook.xlsx.load(buffer as any); // Cast to any to avoid type mismatch with exceljs

            // 3. Parse Data
            // Transactions
            const transactionsSheet = workbook.getWorksheet('Transactions');
            const transactions: Transaction[] = [];
            transactionsSheet?.eachRow((row, rowNumber) => {
                if (rowNumber === 1) return; // Skip header
                const values = row.values as any[];
                transactions.push({
                    id: values[1],
                    date: values[2],
                    type: values[3],
                    category: values[4],
                    amount: Number(values[5]),
                    accountId: values[6],
                    toAccountId: values[9], // load from new column
                    memo: values[7],
                    createdAt: values[8]
                } as Transaction);
            });

            // Accounts
            const accountsSheet = workbook.getWorksheet('Accounts');
            const accounts: Account[] = [];
            accountsSheet?.eachRow((row, rowNumber) => {
                if (rowNumber === 1) return;
                const values = row.values as any[];
                accounts.push({
                    id: values[1],
                    name: values[2],
                    type: values[3],
                    balance: Number(values[4]),
                    closingDay: values[5] ? Number(values[5]) : undefined,
                    paymentDay: values[6] ? Number(values[6]) : undefined,
                    linkedBankAccountId: values[7],
                    paymentDayShift: values[8] as 'BEFORE' | 'AFTER' | 'NONE' | undefined
                } as Account);
            });

            // Subscriptions
            const subsSheet = workbook.getWorksheet('Subscriptions');
            const subscriptions: Subscription[] = [];
            subsSheet?.eachRow((row, rowNumber) => {
                if (rowNumber === 1) return;
                const values = row.values as any[];
                subscriptions.push({
                    id: values[1],
                    name: values[2],
                    amount: Number(values[3]),
                    categoryId: values[4],
                    accountId: values[5],
                    paymentDay: Number(values[6]),
                    isActive: values[7] === 'true' || values[7] === true
                } as Subscription);
            });

            // Categories
            const catsSheet = workbook.getWorksheet('Categories');
            const categories: Category[] = [];
            catsSheet?.eachRow((row, rowNumber) => {
                if (rowNumber === 1) return;
                const values = row.values as any[];
                categories.push({
                    id: values[1],
                    name: values[2],
                    icon: values[3],
                    color: values[4],
                    type: values[5]
                } as Category);
            });

            // If categories are empty (e.g. old file), load initial ones but don't save yet?
            // Or better, if loaded data has no categories, we should probably generate them on the fly
            // in the app logic, but here we just return what is in file.
            // App component can handle migration.
            let finalCategories = categories;
            if (finalCategories.length === 0) {
                finalCategories = BudgetUtils.getInitialCategories();
            }

            return {
                transactions,
                accounts,
                subscriptions,
                categories: finalCategories,
                settings: { currency: 'JPY', theme: 'system' } // Default for now
            };

        } catch (error) {
            console.error('Error loading file:', error);
            return null; // File not found or error
        }
    }

    /**
     * データをExcelに書き出して保存する
     */
    async saveData(data: BudgetBookData): Promise<void> {
        const workbook = new ExcelJS.Workbook();

        // Transactions
        const tSheet = workbook.addWorksheet('Transactions');
        tSheet.columns = [
            { header: 'ID', key: 'id', width: 36 },
            { header: 'Date', key: 'date', width: 15 },
            { header: 'Type', key: 'type', width: 10 },
            { header: 'Category', key: 'category', width: 20 },
            { header: 'Amount', key: 'amount', width: 15 },
            { header: 'AccountID', key: 'accountId', width: 36 },
            { header: 'Memo', key: 'memo', width: 30 },
            { header: 'CreatedAt', key: 'createdAt', width: 25 },
            { header: 'ToAccountID', key: 'toAccountId', width: 36 }, // Added
        ];
        data.transactions.forEach(t => tSheet.addRow(t));

        // Accounts
        const aSheet = workbook.addWorksheet('Accounts');
        aSheet.columns = [
            { header: 'ID', key: 'id', width: 36 },
            { header: 'Name', key: 'name', width: 20 },
            { header: 'Type', key: 'type', width: 15 },
            { header: 'Balance', key: 'balance', width: 15 },
            { header: 'ClosingDay', key: 'closingDay', width: 10 },
            { header: 'PaymentDay', key: 'paymentDay', width: 10 },
            { header: 'LinkedBankId', key: 'linkedBankAccountId', width: 36 },
            { header: 'PaymentDayShift', key: 'paymentDayShift', width: 15 },
        ];
        data.accounts.forEach(a => aSheet.addRow(a));

        // Subscriptions
        const sSheet = workbook.addWorksheet('Subscriptions');
        sSheet.columns = [
            { header: 'ID', key: 'id', width: 36 },
            { header: 'Name', key: 'name', width: 20 },
            { header: 'Amount', key: 'amount', width: 15 },
            { header: 'CategoryId', key: 'categoryId', width: 20 },
            { header: 'AccountId', key: 'accountId', width: 36 },
            { header: 'PaymentDay', key: 'paymentDay', width: 10 },
            { header: 'IsActive', key: 'isActive', width: 10 },
        ];
        if (data.subscriptions) {
            data.subscriptions.forEach(s => sSheet.addRow(s));
        }

        // Categories
        const cSheet = workbook.addWorksheet('Categories');
        cSheet.columns = [
            { header: 'ID', key: 'id', width: 36 },
            { header: 'Name', key: 'name', width: 20 },
            { header: 'Icon', key: 'icon', width: 20 },
            { header: 'Color', key: 'color', width: 15 },
            { header: 'Type', key: 'type', width: 15 },
        ];
        if (data.categories) {
            data.categories.forEach(c => cSheet.addRow(c));
        }

        await this.saveWorkbook(workbook);

        // Also export for Shortcuts
        ShortcutService.exportShortcutData(data).catch(err => console.error('Shortcut export error:', err));
    }

    private async saveWorkbook(workbook: ExcelJS.Workbook): Promise<void> {
        // Write to buffer
        const buffer = await workbook.xlsx.writeBuffer();

        // Write to Filesystem
        const base64Data = Buffer.from(buffer).toString('base64');

        await Filesystem.writeFile({
            path: FILE_NAME,
            data: base64Data,
            directory: Directory.Documents,
        });
    }

    /**
     * ファイルが存在するか確認
     */
    async exists(): Promise<boolean> {
        try {
            await Filesystem.stat({
                path: FILE_NAME,
                directory: Directory.Documents
            });
            return true;
        } catch {
            return false;
        }
    }
}

export const excelService = new ExcelService();
