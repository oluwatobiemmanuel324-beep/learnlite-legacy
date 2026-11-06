import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { AIMemoryEngine } from '../services/aiMemoryEngine.js';

const prisma = new PrismaClient();

export const registerChatSocketHandlers = (io) => {
  // Socket authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
      if (!token) return next(new Error('Missing authentication token.'));
      
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
      socket.user = decoded;
      next();
    } catch (err) {
      next(new Error('Invalid or expired authentication token.'));
    }
  });

  io.on('connection', (socket) => {
    // Join or leave specific group study rooms
    socket.on('join_group', ({ groupId }) => {
      if (groupId) socket.join(groupId);
    });

    socket.on('leave_group', ({ groupId }) => {
      if (groupId) socket.leave(groupId);
    });

    // Handle incoming messages
    socket.on('send_message', async (data) => {
      const { groupId, content } = data;
      const userId = socket.user?.id || socket.user?.userId;

      if (!groupId || !content) return;

      try {
        // 1. Save user message to database
        const message = await prisma.message.create({
          data: { 
            groupId, 
            senderId: userId, 
            content 
          },
          include: { 
            sender: { 
              select: { id: true, fullName: true, avatarUrl: true, role: true } 
            } 
          },
        });

        // Broadcast user message to all members in the group room
        io.to(groupId).emit('new_message', message);

        // 2. Check if the message tags the AI (@learnlite) case-insensitively
        if (/@learnlite/i.test(content)) {
          const cleanPrompt = content.replace(/@learnlite/gi, '').trim();
          
          // Emit typing indicator for the bot
          io.to(groupId).emit('bot_typing', { groupId, isTyping: true });

          // Generate response using the AI Memory Engine
          const botReplyText = await AIMemoryEngine.generateBotResponse(groupId, userId, cleanPrompt, { includeQuiz: true });

          // Save bot response to database
          const botMessage = await prisma.message.create({
            data: { 
              groupId, 
              senderId: null, 
              isBot: true, 
              content: botReplyText 
            },
          });

          // Stop typing indicator and broadcast bot response
          io.to(groupId).emit('bot_typing', { groupId, isTyping: false });
          io.to(groupId).emit('new_message', {
            ...botMessage,
            sender: { 
              id: 'bot', 
              fullName: 'LearnLite AI', 
              avatarUrl: '/assets/bot-avatar.png', 
              role: 'BOT' 
            },
          });
        }
      } catch (error) {
        console.error('Chat socket message error:', error);
        socket.emit('error_message', { message: 'Failed to process chat message.' });
      }
    });
  });
};