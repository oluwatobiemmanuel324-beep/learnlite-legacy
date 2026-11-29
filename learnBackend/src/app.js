import 'dotenv/config';
import express from 'express';
import cors from 'cors';

// Import route modules
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import onboardingRoutes from './routes/onboardingRoutes.js';
import marketplaceOnboardingRoutes from './routes/marketplaceOnboardingRoutes.js';
import roadmapRoutes from './routes/roadmapRoutes.js';
import exploreRoutes from './routes/exploreRoutes.js';
import walletRoutes from './routes/walletRoutes.js';
import coinRoutes from './routes/coinRoutes.js';
import supportRoutes from './routes/supportRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import feedRoutes from './routes/feedRoutes.js';
import postRoutes from './routes/postRoutes.js';
import instructorRoadmapRoutes from './routes/instructorRoadmapRoutes.js';
import marketplaceAdminRoutes from './routes/marketplaceAdminRoutes.js';
import adminRoutes from './routes/admin/adminRoutes.js';
import publicShowcaseRoutes from './routes/admin/publicShowcaseRoutes.js';
import { instructorRouter, mentorRouter } from './routes/instructorGroupRoutes.js';
import eliteBuilderRoutes from './routes/eliteBuilderRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import { handleOpayDepositWebhook } from './controllers/depositWebhookController.js';

const app = express();

const normalizeOrigin = (origin) => {
  try {
    return new URL(origin).origin;
  } catch {
    return null;
  }
};

const isAllowedNgrokOrigin = (origin) => {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_NGROK_CORS !== 'true') {
    return false;
  }
  try {
    const url = new URL(origin);
    return url.protocol === 'https:' &&
      (url.hostname.endsWith('.ngrok-free.dev') || url.hostname.endsWith('.ngrok.io'));
  } catch {
    return false;
  }
};

const configuredOrigins = [
  process.env.FRONTEND_URL,
  process.env.STAGING_FRONTEND_URL,
  process.env.FRONTEND_URLS,
  process.env.VERCEL_FRONTEND_URL,
  process.env.NGROK_URL,
  process.env.NGROK_URLS,
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
]
  .filter(Boolean)
  .flatMap((value) => String(value).split(','))
  .map((origin) => normalizeOrigin(origin.trim()))
  .filter(Boolean);

const allowedOrigins = new Set(configuredOrigins);
if (process.env.NODE_ENV !== 'production') {
  allowedOrigins.add('http://localhost:5173');
  allowedOrigins.add('http://127.0.0.1:5173');
}

// Middleware
app.use(cors({
  origin(origin, callback) {
    const normalizedOrigin = normalizeOrigin(origin);
    if (!origin || allowedOrigins.has(normalizedOrigin) || isAllowedNgrokOrigin(normalizedOrigin)) {
      return callback(null, true);
    }
    const error = new Error(`CORS origin is not allowed: ${origin}`);
    error.status = 403;
    error.code = 'CORS_ORIGIN_NOT_ALLOWED';
    return callback(error);
  },
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Lightweight Database & System Health Check
app.get(['/api/health', '/api/v1/health'], async (req, res) => {
  const { pingDatabase } = await import('./config/db.js');
  const dbStatus = await pingDatabase(3000);
  const status = dbStatus.ok ? 200 : 503;
  return res.status(status).json({
    status: dbStatus.ok ? 'healthy' : 'degraded',
    database: dbStatus.ok ? 'connected' : 'unreachable',
    error: dbStatus.error || null,
    timestamp: new Date().toISOString(),
  });
});

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/onboarding', onboardingRoutes);
app.use('/api/onboarding', marketplaceOnboardingRoutes);      // Role selection endpoints
app.use('/api/roadmaps', roadmapRoutes);
app.use('/api/explore', exploreRoutes);
app.use('/api/v1/wallet', walletRoutes);
app.use('/api/v1/wallet', coinRoutes);                        // Coins & OPay deposit
app.use('/api/v1/support', supportRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/study-groups', chatRoutes); // Backward compatibility for legacy study-groups components
app.use('/api/feed', feedRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/v1/instructor/roadmaps', instructorRoadmapRoutes); // Instructor roadmap CRUD
app.use('/api/v1/admin/marketplace', marketplaceAdminRoutes);                // Legacy marketplace admin panel
app.use('/api/v1/admin', adminRoutes);                               // Unified governance admin routes
app.use('/api/v1/public', publicShowcaseRoutes);                     // Public growth showcase routes
app.use('/api/v1/instructor', instructorRouter);                 // Instructor group token & directory
app.use('/api/v1/mentor/secure-channel', mentorRouter);          // Secure hash-token group channels
app.use('/api/v1/elite-builder', eliteBuilderRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.post('/api/v1/payments/opay-webhook', handleOpayDepositWebhook);

// Base route test
app.get('/', (req, res) => {
  res.status(200).json({ success: true, message: 'LearnLite API is running successfully 🚀' });
});

// Global Error Handler
app.use((err, req, res, next) => {
  if (err.code === 'CORS_ORIGIN_NOT_ALLOWED') {
    return res.status(403).json({ success: false, message: 'This frontend origin is not allowed by the API.' });
  }
  console.error('Global Server Error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

export default app;