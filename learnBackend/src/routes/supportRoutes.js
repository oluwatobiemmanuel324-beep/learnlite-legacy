import { Router } from 'express';
import { createTicket, getMyTickets, respondToTicket } from '../controllers/supportController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(protect);
router.post('/tickets', createTicket);
router.get('/tickets/my-tickets', getMyTickets);
router.post('/tickets/:id/responses', respondToTicket);

export default router;
