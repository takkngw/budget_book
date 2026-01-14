import { isHoliday } from 'japanese-holidays';
import { addDays, subDays, isWeekend, lastDayOfMonth } from 'date-fns';

export class DateUtils {
    /**
     * 指定された年月の支払い日（営業日）を計算する
     * @param year 対象年
     * @param month 対象月 (1-12)
     * @param paymentDay 設定された支払日 (99は月末)
     * @param shiftType 休日補正設定 ('BEFORE' | 'AFTER' | 'NONE')
     * @returns 計算された日付 (Dateオブジェクト)
     */
    static getPaymentDate(year: number, month: number, paymentDay: number, shiftType: 'BEFORE' | 'AFTER' | 'NONE' = 'NONE'): Date {
        // Base Date Calculation
        let baseDate = new Date(year, month - 1, 1);

        if (paymentDay === 99) {
            baseDate = lastDayOfMonth(baseDate);
        } else {
            // 月の日数を超える場合はその月の末日とする (例: 2月30日 -> 2月28日)
            const lastDay = lastDayOfMonth(baseDate).getDate();
            const day = Math.min(paymentDay, lastDay);
            baseDate = new Date(year, month - 1, day);
        }

        if (shiftType === 'NONE') {
            return baseDate;
        }

        // Shift Calculation
        let checkDate = baseDate;
        const maxIterations = 30; // 安全装置
        let i = 0;

        while (i < maxIterations) {
            // 土日 or 祝日 かどうか
            const isWeekEnd = isWeekend(checkDate);
            const isPublicHoliday = !!isHoliday(checkDate);

            if (!isWeekEnd && !isPublicHoliday) {
                return checkDate; // 平日なら確定
            }

            // 休日なのでシフトする
            if (shiftType === 'BEFORE') {
                checkDate = subDays(checkDate, 1);
            } else {
                checkDate = addDays(checkDate, 1);
            }
            i++;
        }

        return baseDate; // Fallback
    }
}
