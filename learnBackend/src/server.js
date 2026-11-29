import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

import 'dotenv/config';
import http from 'http';
import { Server } from 'socket.io';
import app from './app.js';
import { registerChatSocketHandlers } from './sockets/chatSocket.js';
import { initFeedCron } from './services/feedGenerator.js';
import { initNewsIngestionCron } from './services/newsIngestionService.js';
import db from './config/db.js';

const server = http.createServer(app);
const socketOrigins = [
  process.env.FRONTEND_URL,
  process.env.STAGING_FRONTEND_URL,
  process.env.FRONTEND_URLS,
  process.env.VERCEL_FRONTEND_URL,
  process.env.NGROK_URL,
  process.env.NGROK_URLS,
]
  .filter(Boolean)
  .flatMap((value) => String(value).split(',').map((origin) => origin.trim()));

// Initialize Socket.io with CORS configuration
const io = new Server(server, { 
  cors: { 
    origin: socketOrigins.length ? socketOrigins : ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
    methods: ['GET', 'POST'] 
  } 
});

// Register chat and AI memory handlers
registerChatSocketHandlers(io);
initFeedCron();
initNewsIngestionCron();

const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT} (0.0.0.0) 🚀`);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('[Process] Unhandled promise rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('[Process] Uncaught exception:', error);
  // Log critical error but keep HTTP server active to avoid 502 Bad Gateway
});

const shutdown = (signal) => {
  console.log(`[Process] ${signal} received. Shutting down gracefully.`);
  server.close(async () => {
    await db.$disconnect();
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));