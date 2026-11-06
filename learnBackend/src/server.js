import http from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import app from './app.js';
import { registerChatSocketHandlers } from './sockets/chatSocket.js';
import { initFeedCron } from './services/feedGenerator.js';
import { initNewsIngestionCron } from './services/newsIngestionService.js';
import db from './config/db.js';

dotenv.config();

const server = http.createServer(app);

// Initialize Socket.io with CORS configuration
const io = new Server(server, { 
  cors: { 
    origin: '*', 
    methods: ['GET', 'POST'] 
  } 
});

// Register chat and AI memory handlers
registerChatSocketHandlers(io);
initFeedCron();
initNewsIngestionCron();

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT} 🚀`);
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