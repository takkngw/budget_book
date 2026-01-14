
import { excelService } from './ExcelService';
import { BudgetUtils } from '../utils/budgetUtils';
import type { TransactionType } from '../types';

interface AutoSaveParams {
    amount: string;
    type?: string;     // EXPENSE | INCOME | TRANSFER
    category?: string; // name
    memo?: string;
    account?: string;  // name
    toAccount?: string; // name
}

export const AutoSaveService = {
    /**
     * URLを解析してデータを保存する
     * @returns 保存完了メッセージ
     */
    async processUrl(url: string): Promise<string> {
        try {
            const urlObj = new URL(url);
            // URLスキーム起動の場合、ホストがアクション名になる場合がある (budgetbook://add?...)
            // 実際にはキャパシタの appUrlOpen イベントで渡されるURL形式に依存するが、
            // new URL() で解析可能な形式であることを前提とする。

            const params = Object.fromEntries(urlObj.searchParams.entries()) as unknown as AutoSaveParams;

            // 必須チェック
            if (!params.amount) {
                throw new Error('金額(amount)は必須です');
            }

            const amount = parseInt(params.amount, 10);
            if (isNaN(amount)) {
                throw new Error('金額は数値で指定してください');
            }

            // データのロード
            const data = await excelService.loadFile();
            if (!data) {
                throw new Error('データファイルのロードに失敗しました');
            }

            // 口座の特定
            const account = this.findAccountByName(data.accounts, params.account);
            if (!account) {
                throw new Error(`口座「${params.account || '指定なし'}」が見つかりませんでした`);
            }

            const type = (params.type?.toUpperCase() as TransactionType) || 'EXPENSE';
            let categoryId = '';
            let categoryName = params.category || '未分類'; // デフォルト

            // 振替先のaccountIdを格納する変数（TRANSFERの場合のみ使用）
            let toAccountIdValue: string | undefined;

            if (type === 'TRANSFER') {
                // 振替の場合
                if (!params.toAccount) {
                    throw new Error('振替先口座(toAccount)が必要です');
                }
                const toAccount = this.findAccountByName(data.accounts, params.toAccount);
                if (!toAccount) {
                    throw new Error(`振替先口座「${params.toAccount}」が見つかりませんでした`);
                }
                // toAccountId は後で使用
                toAccountIdValue = toAccount.id;
            } else {
                // 通常取引の場合、カテゴリ解決
                const category = data.categories?.find((c: any) => c.name === params.category);
                if (category) {
                    categoryId = category.id;
                    categoryName = category.name;
                }
            }

            const now = new Date();
            const dateStr = now.toISOString().split('T')[0]; // YYYY-MM-DD

            const newTransaction = {
                id: crypto.randomUUID(),
                date: dateStr,
                type: type,
                category: categoryName, // category property expects name
                categoryId: categoryId || type,
                amount: amount,
                memo: params.memo || '',
                accountId: account.id,
                toAccountId: toAccountIdValue,
                createdAt: now.toISOString()
            };

            // 保存
            const updatedData = BudgetUtils.addTransaction(data, newTransaction);
            await excelService.saveData(updatedData);

            return `保存しました: ¥${amount.toLocaleString()} (${type === 'TRANSFER' ? '振替' : categoryName})`;

        } catch (error) {
            console.error('AutoSave Error:', error);
            if (error instanceof Error) {
                throw error;
            }
            throw new Error('不明なエラーが発生しました');
        }
    },

    findAccountByName(accounts: any[], name?: string) {
        if (!accounts || accounts.length === 0) return null;
        if (!name) return accounts[0]; // 指定がなければ先頭(メイン)口座

        // 完全一致検索
        let acc = accounts.find(a => a.name === name);
        if (acc) return acc;

        // 部分一致検索 (便利機能)
        acc = accounts.find(a => a.name.includes(name));
        return acc || accounts[0]; // 見つからなければデフォルト
    }
};
