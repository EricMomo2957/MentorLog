import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCreditHours } from '../src/controllers/attendanceController';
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
