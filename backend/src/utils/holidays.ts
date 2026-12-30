import db from '../config/db';

export interface HolidayRecord {
    id?: number;
    holiday_date: string;
    title: string;
    category: string;
}

/**
 * Standard fixed-date Philippine Regular & Special Non-Working Holidays for any year.
 */
export const buildPhilippineHolidaysForYear = (year: number): HolidayRecord[] => [
    { holiday_date: `${year}-01-01`, title: "New Year's Day", category: 'Public Holiday' },
    { holiday_date: `${year}-02-25`, title: 'EDSA People Power Revolution Anniversary', category: 'Public Holiday' },
    { holiday_date: `${year}-04-09`, title: 'Araw ng Kagitingan (Day of Valor)', category: 'Public Holiday' },
    { holiday_date: `${year}-05-01`, title: 'Labor Day', category: 'Public Holiday' },
    { holiday_date: `${year}-06-12`, title: 'Independence Day', category: 'Public Holiday' },
    { holiday_date: `${year}-08-21`, title: 'Ninoy Aquino Day', category: 'Public Holiday' },
    { holiday_date: `${year}-11-01`, title: "All Saints' Day", category: 'Public Holiday' },
    { holiday_date: `${year}-11-02`, title: "All Souls' Day", category: 'Public Holiday' },
    { holiday_date: `${year}-11-30`, title: 'Bonifacio Day', category: 'Public Holiday' },
    { holiday_date: `${year}-12-08`, title: 'Feast of the Immaculate Conception', category: 'Public Holiday' },
    { holiday_date: `${year}-12-24`, title: 'Christmas Eve', category: 'Public Holiday' },
    { holiday_date: `${year}-12-25`, title: 'Christmas Day', category: 'Public Holiday' },
    { holiday_date: `${year}-12-30`, title: 'Rizal Day', category: 'Public Holiday' },
    { holiday_date: `${year}-12-31`, title: 'Last Day of the Year', category: 'Public Holiday' },
];

const formatDateValToYmd = (val: any, tz: string = 'Asia/Manila'): string => {
    if (!val) return '';
    if (typeof val === 'string') return val.split('T')[0];
    if (val instanceof Date) {
        try {
            const parts = new Intl.DateTimeFormat('en-CA', {
                timeZone: tz,
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
            }).formatToParts(val);
            const p: Record<string, string> = {};
            parts.forEach((pt) => { p[pt.type] = pt.value; });
            return `${p.year}-${p.month}-${p.day}`;
        } catch {
            return `${val.getFullYear()}-${String(val.getMonth() + 1).padStart(2, '0')}-${String(val.getDate()).padStart(2, '0')}`;
        }
    }
    return String(val).split('T')[0];
};

/**
 * Loads all holiday / class-suspension dates from `ojt_holidays` as a fast lookup Map<YYYY-MM-DD, title>.
 */
export const getHolidayDateMap = async (tz: string = 'Asia/Manila'): Promise<Map<string, string>> => {
    const map = new Map<string, string>();
    try {
        const [rows]: any = await db.execute(
            'SELECT holiday_date, title FROM ojt_holidays ORDER BY holiday_date ASC'
        );
        (rows || []).forEach((r: any) => {
            const ymd = formatDateValToYmd(r.holiday_date, tz);
            if (ymd) map.set(ymd, r.title || 'Holiday / No-Duty Day');
        });
    } catch {
        // Table may not exist yet in unit-test environments without DB; safely return empty map
    }
    return map;
};

/**
 * Pure helper to determine whether a weekday should be counted as an absence,
 * skipping weekends (Sat/Sun) AND any date present in the holiday/suspension set.
 */
export const shouldCountAsMissedWeekday = (
    dateStr: string,
    dayOfWeek: number,
    todayStr: string,
    currentHour: number,
    loggedDates: Set<string>,
    holidayDates: Set<string>
): boolean => {
    if (dayOfWeek === 0 || dayOfWeek === 6) return false;
    if (holidayDates.has(dateStr)) return false;
    const isToday = dateStr === todayStr;
    if (isToday && currentHour < 18) return false;
    return !loggedDates.has(dateStr);
};
