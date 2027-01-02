import db from '../config/db';
import { createNotification } from '../controllers/notificationController';
import { sendNotificationEmail } from './mailer';
import { getAuthoritativeSystemSettings } from './systemSettings';
import { parseStudentPreferences } from './studentPreferences';

let lastFridayReminderYmd = '';
let lastShiftEndReminderYmd = '';

const getManilaNow = () => {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        weekday: 'short',
        hour12: false,
    }).formatToParts(now);

    const map: Record<string, string> = {};
    parts.forEach((p) => { map[p.type] = p.value; });

    const hour = Number(map.hour === '24' ? '0' : map.hour || 0);
    const minute = Number(map.minute || 0);
    const ymd = `${map.year}-${map.month}-${map.day}`;
    const weekday = map.weekday || '';
    return { hour, minute, ymd, weekday };
};

/**
 * Automated Friday 3:00 PM Weekly Journal Deadline Reminder
 * Notifies active, non-archived interns who have not yet submitted a journal in the past 5 days.
 */
const runFridayJournalReminder = async (todayYmd: string) => {
    try {
        const [interns]: any = await db.execute(
            `SELECT id, full_name, email, student_preferences FROM users
             WHERE role = 'student'
               AND COALESCE(is_active, TRUE) = TRUE
               AND COALESCE(is_archived, FALSE) = FALSE`
        );
        if (!interns || interns.length === 0) return;

        const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        const [submittedRows]: any = await db.execute(
            `SELECT DISTINCT student_id FROM weekly_journals WHERE submitted_at >= ?`,
            [fiveDaysAgo]
        );
        const submittedSet = new Set<number>((submittedRows || []).map((r: any) => Number(r.student_id)));

        const pendingInterns = interns.filter(
            (s: any) =>
                !submittedSet.has(Number(s.id)) &&
                parseStudentPreferences(s.student_preferences).shiftReminders
        );
        for (const stu of pendingInterns) {
            await createNotification(
                stu.id,
                'Weekly Journal Due Today',
                'Friendly reminder: Please submit your Weekly Accomplishment Journal on MentorLog today. Use the 1-click Auto-Fill from Daily Notes button to save time!',
                'info'
            );
            if (stu.email) {
                sendNotificationEmail({
                    to: stu.email,
                    recipientName: stu.full_name,
                    subject: 'MentorLog Reminder: Submit Your Weekly Accomplishment Journal',
                    heading: 'Weekly Journal Due Today',
                    bodyHtml:
                        '<p>This is a friendly Friday reminder to submit your <strong>Weekly Accomplishment Journal</strong> on MentorLog before the end of the day.</p><p>Tip: Open <strong>Weekly Journal</strong> and click <strong>Auto-Fill Daily Notes</strong> to compile your Monday–Friday micro-logs automatically!</p>',
                }).catch(() => {});
            }
        }
        if (pendingInterns.length > 0) {
            console.log(`🗓️ [OJT Scheduler] Sent Friday Weekly Journal reminder to ${pendingInterns.length} intern(s) (${todayYmd}).`);
        }
    } catch (err) {
        console.warn('[OJT Scheduler] Friday journal reminder notice:', err);
    }
};

/**
 * Automated Weekday 5:05 PM Unclosed Shift Reminder
 * Alerts interns who are still clocked in past 5:05 PM so they remember to click End Shift.
 */
const runShiftEndReminder = async (todayYmd: string) => {
    try {
        const [openShifts]: any = await db.execute(
            `SELECT a.user_id, u.full_name, u.student_preferences
             FROM attendance a
             JOIN users u ON u.id = a.user_id
             WHERE a.date = ? AND a.clock_out IS NULL AND COALESCE(u.is_archived, FALSE) = FALSE`,
            [todayYmd]
        );
        if (!openShifts || openShifts.length === 0) return;

        const optedInShifts = openShifts.filter(
            (row: any) => parseStudentPreferences(row.student_preferences).shiftReminders
        );
        if (optedInShifts.length === 0) return;

        for (const row of optedInShifts) {
            await createNotification(
                row.user_id,
                'Remember to End Your Shift',
                'It is past 5:00 PM and your MentorLog shift is still active. Please click End Shift (or log your overtime) so your hours are recorded accurately.',
                'warning'
            );
        }
        console.log(`⏰ [OJT Scheduler] Sent 5:05 PM shift-end reminder to ${optedInShifts.length} active intern(s) (${todayYmd}).`);
    } catch (err) {
        console.warn('[OJT Scheduler] Shift-end reminder notice:', err);
    }
};

/**
 * Starts the lightweight built-in OJT background scheduler (checks every 15 minutes).
 */
export const startOjtScheduler = () => {
    const tick = async () => {
        try {
            const settings = await getAuthoritativeSystemSettings();
            if (settings.maintenanceMode) return;

            const { hour, minute, ymd, weekday } = getManilaNow();
            const isWeekday = !['Sat', 'Sun'].includes(weekday);

            // Friday between 15:00 and 16:30 Manila time
            if (weekday === 'Fri' && hour === 15 && lastFridayReminderYmd !== ymd) {
                lastFridayReminderYmd = ymd;
                await runFridayJournalReminder(ymd);
            }

            // Mon-Fri between 17:05 and 17:45 Manila time
            if (isWeekday && hour === 17 && minute >= 5 && lastShiftEndReminderYmd !== ymd) {
                lastShiftEndReminderYmd = ymd;
                await runShiftEndReminder(ymd);
            }
        } catch (err) {
            console.warn('[OJT Scheduler] Tick error:', err);
        }
    };

    // Check every 15 minutes; unref so it never blocks graceful shutdown or unit tests
    const timer = setInterval(tick, 15 * 60 * 1000);
    if (typeof timer.unref === 'function') timer.unref();
    console.log('⏱️  OJT Automated Reminder Scheduler: ACTIVE');
};
