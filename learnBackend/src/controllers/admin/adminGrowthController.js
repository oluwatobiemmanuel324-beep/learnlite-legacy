import prisma from '../../config/db.js';
import { createAuditLog } from '../../middlewares/adminAuth.js';

export const listPromoBlocks = async (req, res) => {
  try {
    const blocks = await prisma.websitePromoBlock.findMany({
      orderBy: { updatedAt: 'desc' }
    });
    return res.status(200).json({ success: true, data: blocks });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const upsertPromoBlock = async (req, res) => {
  try {
    const { sectionKey, headline, subheadline, highlightedData, reason } = req.body;

    if (!sectionKey || !headline) {
      return res.status(400).json({ success: false, message: 'sectionKey and headline are required.' });
    }

    const block = await prisma.websitePromoBlock.upsert({
      where: { sectionKey },
      update: {
        headline,
        subheadline: subheadline || '',
        highlightedData: highlightedData || {},
        updatedBy: req.admin.email,
      },
      create: {
        sectionKey,
        headline,
        subheadline: subheadline || '',
        highlightedData: highlightedData || {},
        updatedBy: req.admin.email,
      }
    });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'UPSERT_PROMO_BLOCK',
      targetId: sectionKey,
      reason: reason || `Updated promo block "${sectionKey}"`,
    });

    return res.status(200).json({ success: true, data: block });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const listAdCampaigns = async (req, res) => {
  try {
    const { platform, status } = req.query;
    const where = {};
    if (platform && platform !== 'ALL') where.platform = platform;
    if (status && status !== 'ALL') where.status = status;

    const campaigns = await prisma.adCampaign.findMany({
      where,
      orderBy: { createdAt: 'desc' }
    });

    return res.status(200).json({ success: true, data: campaigns });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const createAdCampaign = async (req, res) => {
  try {
    const { platform, hookHeadline, primaryCopy, scriptBrief, targetNiche, status = 'DRAFT', reason } = req.body;

    if (!platform || !hookHeadline || !primaryCopy) {
      return res.status(400).json({ success: false, message: 'platform, hookHeadline, and primaryCopy are required.' });
    }

    const campaign = await prisma.adCampaign.create({
      data: {
        platform,
        hookHeadline: hookHeadline.trim(),
        primaryCopy: primaryCopy.trim(),
        scriptBrief: scriptBrief ? scriptBrief.trim() : '',
        targetNiche: targetNiche ? targetNiche.trim() : 'General',
        status: status || 'DRAFT',
        createdBy: req.admin.email,
      }
    });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'CREATE_AD_CAMPAIGN',
      targetId: campaign.id,
      reason: reason || `Created ad campaign [${platform}] "${hookHeadline}"`,
    });

    return res.status(201).json({ success: true, data: campaign });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateAdCampaign = async (req, res) => {
  try {
    const { id } = req.params;
    const { platform, hookHeadline, primaryCopy, scriptBrief, targetNiche, status, reason } = req.body;

    const campaign = await prisma.adCampaign.update({
      where: { id },
      data: {
        ...(platform && { platform }),
        ...(hookHeadline && { hookHeadline: hookHeadline.trim() }),
        ...(primaryCopy && { primaryCopy: primaryCopy.trim() }),
        ...(scriptBrief !== undefined && { scriptBrief: scriptBrief.trim() }),
        ...(targetNiche && { targetNiche: targetNiche.trim() }),
        ...(status && { status }),
      }
    });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'UPDATE_AD_CAMPAIGN',
      targetId: id,
      reason: reason || `Updated ad campaign: "${campaign.hookHeadline}"`,
    });

    return res.status(200).json({ success: true, data: campaign });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteAdCampaign = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const campaign = await prisma.adCampaign.delete({ where: { id } });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'DELETE_AD_CAMPAIGN',
      targetId: id,
      reason: reason || `Deleted ad campaign "${campaign.hookHeadline}"`,
    });

    return res.status(200).json({ success: true, message: 'Campaign deleted.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
