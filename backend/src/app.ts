import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';        

// Route Imports
import authRoutes from './routes/authRoutes';
import attendanceRoutes from './routes/attendanceRoutes'; 
import adminRoutes from './routes/adminRoutes'; 
import taskRoutes from './routes/taskRoutes';
import eventRoutes from './routes/eventRoutes';
import requestRoutes from './routes/requestRoutes';
import feedbackRoutes from './routes/feedbackRoutes';
import { announcementRouter } from './routes/announcementRoutes';
import { analyticsRouter } from './routes/analyticsRoutes';
import progressRoutes from './routes/progressTrackingRoutes';
import askQuestionRoutes from './routes/AskQuestionRoutes';
import documentSubmissionRoutes from './routes/documentSubmissionRoutes';
import notificationRoutes from './routes/notificationRoutes';
import evaluationRoutes from './routes/evaluationRoutes';
import journalRoutes from './routes/journalRoutes';
import dailyRoutes from './routes/dailyRoutes';
import supervisorRoutes from './routes/supervisorRoutes';

import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { requestLatencyLogger, sanitizeInputs, rejectHoneypotSpam } from './middleware/validateMiddleware';
import { globalErrorHandler } from './middleware/errorMiddleware';

// Load environment variables
dotenv.config();

// Initialize Express
const app = express();
app.set('trust proxy', 1);

// ==========================================
// Security & Core Middleware
// ==========================================
// 1. Dynamic CORS FIRST (must run before HTTPS redirects, helmet, and rate limiters so OPTIONS preflights always get Access-Control-Allow-Origin)
const defaultOrigins = [
    'https://mentor-log-two.vercel.app',
    'http://localhost:5173',
    'http://localhost:3000',
];
const envOrigins = process.env.CLIENT_URL
    ? process.env.CLIENT_URL.split(',').map((url) => url.trim().replace(/\/+$/, '')).filter(Boolean)
    : [];
const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

const corsOptions: cors.CorsOptions = {
    origin: (origin, callback) => {
        const cleanOrigin = origin ? origin.replace(/\/+$/, '') : '';
        if (
            !origin ||
            allowedOrigins.includes(cleanOrigin) ||
            allowedOrigins.includes('*') ||
            (process.env.NODE_ENV !== 'production' && cleanOrigin.startsWith('http://localhost'))
        ) {
            callback(null, true);
        } else {
            callback(new Error(`CORS policy violation: ${origin} is not allowed`));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// 2. Force HTTPS in production for non-OPTIONS requests behind reverse proxies (Render / Vercel / Nginx)
app.use((req, res, next) => {
    if (process.env.NODE_ENV === 'production' && req.method !== 'OPTIONS') {
        const rawProto = Array.isArray(req.headers['x-forwarded-proto'])
            ? req.headers['x-forwarded-proto'][0]
            : req.headers['x-forwarded-proto'];
        const firstProto = typeof rawProto === 'string'
            ? rawProto.split(',')[0].trim().toLowerCase()
            : '';
        const host = req.headers.host || '';
        const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
        if (firstProto === 'http' && !isLocal) {
            return res.redirect(301, `https://${host}${req.originalUrl}`);
        }
    }
    return next();
});

// 3. Helmet Security Headers (configured to allow static image uploads & cross-origin API calls)
app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
}));
app.use(express.json({ limit: '2mb' }));
app.use(requestLatencyLogger);
app.use(sanitizeInputs);
app.use(rejectHoneypotSpam);

// 3. Brute-Force & Spam Rate Limiters
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many attempts from this IP. Please try again in 15 minutes." }
});

const otpSpamLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 12,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many verification code requests. Please wait 15 minutes before retrying." }
});

// 4. Global API Rate Limiter for General Endpoints (400 requests / 15 mins)
const globalApiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 400, // Limit each IP to 400 requests per 15-minute window
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "System Busy: Too many requests sent from your IP address. Please wait a few minutes." }
});

app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/send-otp', otpSpamLimiter);
app.use('/api/auth/verify-otp', authLimiter);
app.use('/api/auth/resend-otp', otpSpamLimiter);
app.use('/api/auth/forgot-password', otpSpamLimiter);
app.use('/api/', globalApiLimiter);

import { checkDbConnection } from './config/db';
import { servePersistentUploads } from './utils/fileStorage';
import { startOjtScheduler } from './utils/ojtScheduler';

// Serve static files for uploads — checks local cache first, then automatically
// streams from PostgreSQL `stored_files` so uploads persist across Render restarts.
app.use('/uploads', servePersistentUploads, express.static(path.resolve(__dirname, '../uploads')));

// Health Check Endpoint with live DB latency, uptime, and SMTP readiness telemetry
app.get('/api/health', async (_req, res) => {
    const started = Date.now();
    const isDbConnected = await checkDbConnection();
    const dbLatencyMs = Date.now() - started;
    const memMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
    res.status(isDbConnected ? 200 : 503).json({
        status: isDbConnected ? 'UP' : 'DEGRADED',
        database: isDbConnected ? 'CONNECTED' : 'DISCONNECTED',
        dbLatencyMs,
        smtpConfigured: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
        uptimeSeconds: Math.floor(process.uptime()),
        memoryMb: memMb,
        timestamp: new Date().toISOString()
    });
});

// 1. Authentication
app.use('/api/auth', authRoutes);

// 2. Admin Logic (Includes Students, Users, and the new Audit Logs)
app.use('/api/admin', adminRoutes);

// 3. OJT Core Features
app.use('/api/attendance', attendanceRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/progress', progressRoutes);

// 4. Communication & Intelligence
app.use('/api/announcements', announcementRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/questions', askQuestionRoutes);

// 5. Document Management, Evaluations, Journals & Notifications
app.use('/api/documents', documentSubmissionRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/evaluations', evaluationRoutes);
app.use('/api/journals', journalRoutes);
app.use('/api/daily', dailyRoutes);
app.use('/api/supervisor', supervisorRoutes);

// Global JSON Error Handler (must remain after all routes)
app.use(globalErrorHandler);

// ==========================================
// Server Configuration
// ==========================================
const PORT = process.env.PORT || 5000;

app.listen(PORT, async () => {
    console.log(`🚀 MentorLog Backend running on http://localhost:${PORT}`);
    console.log(`🛡️  Audit Log System: ACTIVE`);
    try {
        await checkDbConnection();
        console.log(`✅ Database connected & schema auto-migrated successfully.`);
        startOjtScheduler();
    } catch (err) {
        console.error(`❌ Initial database connection error:`, err);
    }
});

export default app;