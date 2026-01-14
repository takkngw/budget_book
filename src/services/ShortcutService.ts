
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import type { BudgetBookData } from '../types';

const COMPANION_FILE_NAME = 'shortcuts.json';

export const ShortcutService = {
    /**
     * Export accounts and categories to a JSON file in Documents directory
     * This file can be read by iOS Shortcuts app
     */
    async exportShortcutData(data: BudgetBookData): Promise<void> {
        try {
            const exportData = {
                accounts: data.accounts.map(a => a.name),
                categories: data.categories.map(c => c.name),
                updatedAt: new Date().toISOString()
            };

            await Filesystem.writeFile({
                path: COMPANION_FILE_NAME,
                data: JSON.stringify(exportData, null, 2),
                directory: Directory.Documents,
                encoding: Encoding.UTF8
            });

            console.log('Shortcut data exported successfully');
        } catch (error) {
            console.error('Failed to export shortcut data:', error);
            // Fail silently to not disrupt main app flow
        }
    }
};
