import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import {
  getBuilderStatus,
  saveBuilderProfile,
  startBuilderSubscription,
  listBuilderGigs,
  getBuilderWallet,
  applyToGig,
  createInstructorGig,
  submitGigMaterials,
  approveGigMaterials,
} from '../controllers/eliteBuilderController.js';

const router = Router();
router.use(protect);
router.get('/status', getBuilderStatus);
router.post('/profile', saveBuilderProfile);
router.post('/subscription/checkout', startBuilderSubscription);
router.get('/gigs', listBuilderGigs);
router.get('/wallet', getBuilderWallet);
router.post('/gigs', createInstructorGig);
router.post('/gigs/:gigId/apply', applyToGig);
router.post('/deals/:dealId/materials', submitGigMaterials);
router.post('/deals/:dealId/approve', approveGigMaterials);
export default router;
