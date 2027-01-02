import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCreditHours, evaluateClockInWindow } from '../src/controllers/attendanceController';
import { shouldResetRecurringTask } from '../src/controllers/taskController';
import { buildPhilippineHolidaysForYear, shouldCountAsMissedWeekday } from '../src/utils/holidays';
import {
    DEFAULT_STUDENT_PREFERENCES,
    parseStudentPreferences,
    sanitizeStudentPreferences,
} from '../src/utils/studentPreferences';
import {
    DEFAULT_SERVER_SETTINGS,
    resolveRequiredHoursForCourse,
} from '../src/utils/systemSettings';
import { normalizeStorageKey } from '../src/utils/fileStorage';
import { adminOnly, studentOnly } from '../src/middleware/authMiddleware';
import {
    requireFields,
    requirePositiveIntParam,
    sanitizeInputs,
    rejectHoneypotSpam,
} from '../src/middleware/validateMiddleware';
import { globalErrorHandler } from '../src/middleware/errorMiddleware';

const createMockRes = () => {
    let statusCode = 200;
    let body: any = null;
    const res: any = {
        headersSent: false,
        status(code: number) {
            statusCode = code;
            return this;
        },
        json(payload: any) {
            body = payload;
            return this;
        },
        getStatus: () => statusCode,
        getBody: () => body,
    };
    return res;
};

test('1. calculateCreditHours deducts 1-hour lunch break for shifts >= 5.0 hours', () => {
    assert.equal(calculateCreditHours(9.0), 8.0);
    assert.equal(calculateCreditHours(5.0), 4.0);
    assert.equal(calculateCreditHours(8.5), 7.5);
});

test('2. calculateCreditHours does not deduct lunch break for half-day shifts < 5.0 hours', () => {
    assert.equal(calculateCreditHours(4.0), 4.0);
    assert.equal(calculateCreditHours(4.99), 4.99);
    assert.equal(calculateCreditHours(0), 0);
});

test('3. resolveRequiredHoursForCourse matches CHED/university program presets case-insensitively', () => {
    assert.equal(resolveRequiredHoursForCourse('BS Information Technology', DEFAULT_SERVER_SETTINGS), 486);
    assert.equal(resolveRequiredHoursForCourse('bs criminology', DEFAULT_SERVER_SETTINGS), 540);
    assert.equal(resolveRequiredHoursForCourse('BS Hospitality Management', DEFAULT_SERVER_SETTINGS), 600);
    assert.equal(resolveRequiredHoursForCourse('BS Business Administration', DEFAULT_SERVER_SETTINGS), 400);
    assert.equal(resolveRequiredHoursForCourse('Unknown Course', DEFAULT_SERVER_SETTINGS), DEFAULT_SERVER_SETTINGS.requiredOjtHours);
});

test('4. normalizeStorageKey sanitizes path traversal and leading /uploads/ prefixes', () => {
    assert.equal(normalizeStorageKey('/uploads/leaves/doc.pdf'), 'leaves/doc.pdf');
    assert.equal(normalizeStorageKey('uploads\\profiles\\pic.png'), 'profiles/pic.png');
    assert.equal(normalizeStorageKey('../../../etc/passwd'), 'etc/passwd');
});

test('5. adminOnly middleware allows admin and rejects student with 403', () => {
    let nextCalled = false;
    const res = createMockRes();
    adminOnly({ user: { id: 1, role: 'admin' } } as any, res, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, true);

    nextCalled = false;
    adminOnly({ user: { id: 2, role: 'student' } } as any, res, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(res.getStatus(), 403);
});

test('6. studentOnly middleware allows student and rejects admin with 403', () => {
    let nextCalled = false;
    const res = createMockRes();
    studentOnly({ user: { id: 2, role: 'student' } } as any, res, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, true);

    nextCalled = false;
    studentOnly({ user: { id: 1, role: 'admin' } } as any, res, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(res.getStatus(), 403);
});

test('7. requireFields rejects missing or blank fields with 400', () => {
    const mw = requireFields(['email', 'password']);
    const res = createMockRes();
    let called = false;
    mw({ body: { email: '   ', password: '' } } as any, res, () => {
        called = true;
    });
    assert.equal(called, false);
    assert.equal(res.getStatus(), 400);
    assert.deepEqual(res.getBody().missingFields, ['email', 'password']);
});

test('8. requireFields passes when all required fields are provided', () => {
    const mw = requireFields(['email', 'password']);
    const res = createMockRes();
    let called = false;
    mw({ body: { email: 'intern@edu.ph', password: 'secret' } } as any, res, () => {
        called = true;
    });
    assert.equal(called, true);
});

test('9. requirePositiveIntParam rejects non-numeric and zero/negative route IDs', () => {
    const mw = requirePositiveIntParam('id');
    const res1 = createMockRes();
    let called = false;
    mw({ params: { id: 'abc' } } as any, res1, () => { called = true; });
    assert.equal(called, false);
    assert.equal(res1.getStatus(), 400);

    const res2 = createMockRes();
    mw({ params: { id: '0' } } as any, res2, () => { called = true; });
    assert.equal(called, false);
    assert.equal(res2.getStatus(), 400);

    const res3 = createMockRes();
    mw({ params: { id: '42' } } as any, res3, () => { called = true; });
    assert.equal(called, true);
});

test('10. sanitizeInputs trims normal fields while preserving password whitespace', () => {
    const req: any = {
        body: {
            email: '  intern@edu.ph  ',
            full_name: '  Juan Dela Cruz ',
            password: '  keepSpaces  ',
        },
    };
    let called = false;
    sanitizeInputs(req, {} as any, () => { called = true; });
    assert.equal(called, true);
    assert.equal(req.body.email, 'intern@edu.ph');
    assert.equal(req.body.full_name, 'Juan Dela Cruz');
    assert.equal(req.body.password, '  keepSpaces  ');
});

test('11. globalErrorHandler returns 413 for Multer LIMIT_FILE_SIZE errors', () => {
    const res = createMockRes();
    globalErrorHandler({ code: 'LIMIT_FILE_SIZE' }, {} as any, res, () => {});
    assert.equal(res.getStatus(), 413);
    assert.equal(res.getBody().success, false);
});

test('12. globalErrorHandler returns 403 for CORS policy violations', () => {
    const res = createMockRes();
    globalErrorHandler(new Error('CORS policy violation: https://evil.test is not allowed'), {} as any, res, () => {});
    assert.equal(res.getStatus(), 403);
    assert.equal(res.getBody().success, false);
});

test('13. rejectHoneypotSpam blocks populated hidden trap fields and allows clean payloads', () => {
    const resBot = createMockRes();
    let called = false;
    rejectHoneypotSpam({ body: { email: 'bot@spam.test', website: 'http://spam.test' } } as any, resBot, () => {
        called = true;
    });
    assert.equal(called, false);
    assert.equal(resBot.getStatus(), 400);

    const resHuman = createMockRes();
    called = false;
    rejectHoneypotSpam({ body: { email: 'intern@edu.ph', website: '' } } as any, resHuman, () => {
        called = true;
    });
    assert.equal(called, true);
});

test('14. evaluateClockInWindow allows Wednesday 7:30 AM / 7:31 AM clock-in as Present before 8:00 AM', () => {
    // Wednesday = dayOfWeek 3, time = 07:30 and 07:31
    const res730Default = evaluateClockInWindow(7, 30, 3, { shiftStart: '07:30', shiftEnd: '17:00', gracePeriod: 30, allowWeekendAttendance: false });
    assert.equal(res730Default.allowed, true);
    assert.equal(res730Default.status, 'Present');

    // Even when Admin sets shiftStart to 08:00, 7:30 AM / 7:31 AM early check-in is valid Present
    const res731EightAm = evaluateClockInWindow(7, 31, 3, { shiftStart: '08:00', shiftEnd: '17:00', gracePeriod: 0, allowWeekendAttendance: false });
    assert.equal(res731EightAm.allowed, true);
    assert.equal(res731EightAm.status, 'Present');

    // 8:01 AM with 07:30 + 30m grace (= 08:00 cutoff) is allowed but tagged Late
    const res801Late = evaluateClockInWindow(8, 1, 3, { shiftStart: '07:30', shiftEnd: '17:00', gracePeriod: 30, allowWeekendAttendance: false });
    assert.equal(res801Late.allowed, true);
    assert.equal(res801Late.status, 'Late');

    // 6:30 AM before 7:00 AM early check-in window is restricted
    const res630TooEarly = evaluateClockInWindow(6, 30, 3, { shiftStart: '08:00', shiftEnd: '17:00', gracePeriod: 0, allowWeekendAttendance: false });
    assert.equal(res630TooEarly.allowed, false);
});

test('15. shouldCountAsMissedWeekday excludes holidays, suspensions, and weekends from absences', () => {
    const holidays = new Set(['2026-12-25', '2026-12-30']);
    const logged = new Set(['2026-12-28']);

    // Christmas Day (Fri, dow 5) is a holiday -> NOT absent
    assert.equal(shouldCountAsMissedWeekday('2026-12-25', 5, '2026-12-30', 10, logged, holidays), false);
    // Saturday (dow 6) -> NOT absent
    assert.equal(shouldCountAsMissedWeekday('2026-12-26', 6, '2026-12-30', 10, logged, holidays), false);
    // Logged weekday -> NOT absent
    assert.equal(shouldCountAsMissedWeekday('2026-12-28', 1, '2026-12-30', 10, logged, holidays), false);
    // Unlogged regular weekday -> IS absent
    assert.equal(shouldCountAsMissedWeekday('2026-12-29', 2, '2026-12-30', 10, logged, holidays), true);
});

test('16. buildPhilippineHolidaysForYear generates expected Philippine regular holidays', () => {
    const list = buildPhilippineHolidaysForYear(2026);
    assert.ok(list.length >= 14);
    assert.ok(list.some((h) => h.holiday_date === '2026-12-25' && h.title.includes('Christmas')));
    assert.ok(list.some((h) => h.holiday_date === '2026-12-30' && h.title.includes('Rizal')));
});

test('17. shouldResetRecurringTask resets completed daily/weekly routines on a new day or Monday', () => {
    // Daily completed yesterday -> resets today
    assert.equal(shouldResetRecurringTask('daily', 'Completed', '2026-12-30', '2026-12-31'), true);
    // Daily completed today -> stays completed today
    assert.equal(shouldResetRecurringTask('daily', 'Completed', '2026-12-31', '2026-12-31'), false);
    // Weekly completed same week (Wed -> Thu) -> stays completed
    assert.equal(shouldResetRecurringTask('weekly', 'Completed', '2026-12-30', '2026-12-31'), false);
    // Weekly completed last week (Fri -> next Mon) -> resets
    assert.equal(shouldResetRecurringTask('weekly', 'Completed', '2026-12-25', '2026-12-28'), true);
    // One-time task never auto-resets
    assert.equal(shouldResetRecurringTask('none', 'Completed', '2026-12-01', '2026-12-31'), false);
});

test('18. parseStudentPreferences & sanitizeStudentPreferences enforce safe defaults and preserve booleans', () => {
    assert.deepEqual(parseStudentPreferences(null), DEFAULT_STUDENT_PREFERENCES);
    assert.deepEqual(parseStudentPreferences('invalid-json{'), DEFAULT_STUDENT_PREFERENCES);

    const parsed = sanitizeStudentPreferences({
        emailAlertsTask: false,
        compactDashboard: true,
        soundEffects: 'not-a-boolean',
        extraField: 'ignored',
    });
    assert.equal(parsed.emailAlertsTask, false);
    assert.equal(parsed.compactDashboard, true);
    assert.equal(parsed.soundEffects, DEFAULT_STUDENT_PREFERENCES.soundEffects);
    assert.equal(parsed.shiftReminders, true);
});
