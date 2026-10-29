import express from 'express';
import { createStudySpaceResearch } from '../controllers/studySpaceController.js';

const router = express.Router();

router.post('/research', createStudySpaceResearch);

export default router;