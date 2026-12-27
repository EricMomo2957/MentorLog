import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCreditHours } from '../src/controllers/attendanceController';
import {
    DEFAULT_SERVER_SETTINGS,
    resolveRequiredHoursForCourse,
} from '../src/utils/systemSettings';
import { normalizeStorageKey } from '../src/utils/fileStorage';
import { adminOnly, studentOnly } from '../src/middleware/authMiddleware';

test('calculateCreditHours deducts 1-hour lunch break for shifts >= 5.0 hours', () => {
    assert.equal(calculateCreditHours(9.0), 8.0);
    assert.equal(calculateCreditHours(5.0), 4.0);
    assert.equal(calculateCreditHours(8.5), 7.5);
});

test('calculateCreditHours does not deduct lunch break for half-day shifts < 5.0 hours', () => {
    assert.equal(calculateCreditHours(4.0), 4.0);
    assert.equal(calculateCreditHours(4.99), 4.99);
    assert.equal(calculateCreditHours(0), 0);
});

test('resolveRequiredHoursForCourse matches CHED/university program presets case-insensitively', () => {
    assert.equal(resolveRequiredHoursForCourse('BS Information Technology', DEFAULT_SERVER_SETTINGS), 486);
    assert.equal(resolveRequiredHoursForCourse('bs criminology', DEFAULT_SERVER_SETTINGS), 540);
    assert.equal(resolveRequiredHoursForCourse('BS Hospitality Management', DEFAULT_SERVER_SETTINGS), 600);
    assert.equal(resolveRequiredHoursForCourse('BS Business Administration', DEFAULT_SERVER_SETTINGS), 400);
    assert.equal(resolveRequiredHoursForCourse('Unknown Course', DEFAULT_SERVER_SETTINGS), DEFAULT_SERVER_SETTINGS.requiredOjtHours);
});

test('normalizeStorageKey sanitizes path traversal and leading /uploads/ prefixes', () => {
    assert.equal(normalizeStorageKey('/uploads/leaves/doc.pdf'), 'leaves/doc.pdf');
    assert.equal(normalizeStorageKey('uploads\\profiles\\pic.png'), 'profiles/pic.png');
    assert.equal(normalizeStorageKey('../../../etc/passwd'), 'etc/passwd');
});

test('adminOnly middleware allows admin and rejects student with 403', () => {
    let nextCalled = false;
    let statusCode = 0;
    const mockRes: any = {
        status(code: number) {
            statusCode = code;
            return this;
        },
        json() {
            return this;
        },
    };

    adminOnly({ user: { id: 1, role: 'admin' } } as any, mockRes, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, true);

    nextCalled = false;
    adminOnly({ user: { id: 2, role: 'student' } } as any, mockRes, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(statusCode, 403);
});

test('studentOnly middleware allows student and rejects admin with 403', () => {
    let nextCalled = false;
    let statusCode = 0;
    const mockRes: any = {
        status(code: number) {
            statusCode = code;
            return this;
        },
        json() {
            return this;
        },
    };

    studentOnly({ user: { id: 2, role: 'student' } } as any, mockRes, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, true);

    nextCalled = false;
    studentOnly({ user: { id: 1, role: 'admin' } } as any, mockRes, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(statusCode, 403);
});
