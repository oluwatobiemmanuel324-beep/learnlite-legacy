import express from 'express';
import { verifyAdminToken, requireRoles } from '../../middlewares/adminAuth.js';
import { getMe, listDemoAdmins, switchPerspective } from '../../controllers/admin/adminAuthController.js';
import { getDashboardStats } from '../../controllers/admin/adminStatsController.js';
import { listUsers, updateHonorCertificate, updateAdminRole, listAdminStaff, provisionAdmin } from '../../controllers/admin/adminUserController.js';
import { listSkillBranches, createSkillBranch, toggleVerifyBranch, deleteSkillBranch } from '../../controllers/admin/adminSkillBranchController.js';
import { getTargetFields, listRoadmaps, listPosts, createAdminBroadcast, togglePinPost, deletePost } from '../../controllers/admin/adminContentController.js';
import { listWallets, freezeWallet, unfreezeWallet, listGigDeals, resolveGigDispute } from '../../controllers/admin/adminTrustController.js';
import { listPromoBlocks, upsertPromoBlock, listAdCampaigns, createAdCampaign, updateAdCampaign, deleteAdCampaign } from '../../controllers/admin/adminGrowthController.js';
import { listAuditLogs, createQuery, answerQuery, clearQuery } from '../../controllers/admin/adminAuditController.js';
import { listTickets, replyTicket } from '../../controllers/admin/adminTicketController.js';

const router = express.Router();

// Apply admin token check to all routes in this router
router.use(verifyAdminToken);

// ── Auth & Perspective ──
router.get('/auth/me', getMe);
router.get('/auth/demo-admins', listDemoAdmins);
router.post('/auth/switch-perspective', switchPerspective);

// ── Overview KPIs ──
router.get('/stats/overview', getDashboardStats);

// ── Users & Instructor Honor ──
router.get('/users/staff', requireRoles('ROOT_ADMIN'), listAdminStaff);
router.post('/users/provision-admin', requireRoles('ROOT_ADMIN'), provisionAdmin);
router.get('/users', requireRoles('ROOT_ADMIN', 'CONTENT_ADMIN', 'TRUST_ADMIN'), listUsers);
router.patch('/users/:userId/honor', requireRoles('ROOT_ADMIN', 'CONTENT_ADMIN'), updateHonorCertificate);
router.patch('/users/:userId/role', requireRoles('ROOT_ADMIN'), updateAdminRole);

// ── Skill Branches ──
router.get('/skill-branches', listSkillBranches);
router.post('/skill-branches', requireRoles('ROOT_ADMIN', 'CONTENT_ADMIN'), createSkillBranch);
router.patch('/skill-branches/:id/verify', requireRoles('ROOT_ADMIN', 'CONTENT_ADMIN'), toggleVerifyBranch);
router.delete('/skill-branches/:id', requireRoles('ROOT_ADMIN', 'CONTENT_ADMIN'), deleteSkillBranch);

// ── Content & Moderation ──
router.get('/content/categories', getTargetFields);
router.get('/content/roadmaps', listRoadmaps);
router.get('/content/posts', listPosts);
router.post('/content/broadcast', requireRoles('ROOT_ADMIN', 'CONTENT_ADMIN'), createAdminBroadcast);
router.patch('/content/posts/:id/pin', requireRoles('ROOT_ADMIN', 'CONTENT_ADMIN'), togglePinPost);
router.delete('/content/posts/:id', requireRoles('ROOT_ADMIN', 'CONTENT_ADMIN'), deletePost);

// ── Trust, Safety & Escrow ──
router.get('/trust/wallets', requireRoles('ROOT_ADMIN', 'TRUST_ADMIN'), listWallets);
router.patch('/trust/wallets/:walletId/freeze', requireRoles('ROOT_ADMIN', 'TRUST_ADMIN'), freezeWallet);
router.patch('/trust/wallets/:walletId/unfreeze', requireRoles('ROOT_ADMIN', 'TRUST_ADMIN'), unfreezeWallet);
router.get('/trust/gigs', requireRoles('ROOT_ADMIN', 'TRUST_ADMIN'), listGigDeals);
router.patch('/trust/gigs/:id/resolve', requireRoles('ROOT_ADMIN', 'TRUST_ADMIN'), resolveGigDispute);

// ── Growth, Promo & Ads ──
router.get('/growth/promos', listPromoBlocks);
router.post('/growth/promos', requireRoles('ROOT_ADMIN', 'GROWTH_WEB_ADMIN'), upsertPromoBlock);
router.get('/growth/ads', requireRoles('ROOT_ADMIN', 'AD_CREATIVE_ADMIN'), listAdCampaigns);
router.post('/growth/ads', requireRoles('ROOT_ADMIN', 'AD_CREATIVE_ADMIN'), createAdCampaign);
router.patch('/growth/ads/:id', requireRoles('ROOT_ADMIN', 'AD_CREATIVE_ADMIN'), updateAdCampaign);
router.delete('/growth/ads/:id', requireRoles('ROOT_ADMIN', 'AD_CREATIVE_ADMIN'), deleteAdCampaign);

// ── Immutable Audit Log & Accountability ──
router.get('/audit', listAuditLogs);
router.post('/audit/query', requireRoles('ROOT_ADMIN'), createQuery);
router.patch('/audit/query/:queryId/answer', answerQuery);
router.patch('/audit/query/:queryId/clear', requireRoles('ROOT_ADMIN'), clearQuery);

// ── Support Tickets ──
router.get('/tickets', listTickets);
router.patch('/tickets/:id/reply', replyTicket);

export default router;
