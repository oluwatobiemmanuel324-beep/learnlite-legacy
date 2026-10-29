import http from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import app from './app.js';
import { registerChatSocketHandlers } from './sockets/chatSocket.js';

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

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT} 🚀`);
});