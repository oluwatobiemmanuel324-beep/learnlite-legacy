import express from 'express';
import cors from 'cors';

// Import route modules
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import onboardingRoutes from './routes/onboardingRoutes.js';
import roadmapRoutes from './routes/roadmapRoutes.js';
import exploreRoutes from './routes/exploreRoutes.js';
import walletRoutes from './routes/walletRoutes.js';
import supportRoutes from './routes/supportRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import feedRoutes from './routes/feedRoutes.js';
import postRoutes from './routes/postRoutes.js';

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/onboarding', onboardingRoutes);
app.use('/api/roadmaps', roadmapRoutes);
app.use('/api/explore', exploreRoutes);         // <--- This handles /api/explore/topics with your auto-seeding code
app.use('/api/v1/wallet', walletRoutes);
app.use('/api/v1/support', supportRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/feed', feedRoutes);
app.use('/api/posts', postRoutes);

// Base route test
app.get('/', (req, res) => {
  res.status(200).json({ success: true, message: 'LearnLite API is running successfully 🚀' });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Global Server Error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

export default app;