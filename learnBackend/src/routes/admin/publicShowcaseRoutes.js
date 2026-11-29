import express from 'express';
import { getShowcaseData } from '../../controllers/admin/publicShowcaseController.js';

const router = express.Router();

router.get('/showcase', getShowcaseData);

export default router;
