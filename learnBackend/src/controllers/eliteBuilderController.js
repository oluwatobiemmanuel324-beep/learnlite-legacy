import db from '../config/db.js';

const SUBSCRIPTION_PRICE = 5000;
const SUBSCRIPTION_DAYS = 30;

async function refreshBuilderStatus(userId) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, subscriptionExpiresAt: true, builderStatus: true, walletBalance: true },
  });
  if (!user || user.role !== 'ELITE_BUILDER') return user;
  const active = user.subscriptionExpiresAt && user.subscriptionExpiresAt > new Date();
  const builderStatus = active ? 'ACTIVE' : 'EXPIRED';
  if (user.builderStatus !== builderStatus) {
    return db.user.update({ where: { id: userId }, data: { builderStatus }, select: { id: true, role: true, subscriptionExpiresAt: true, builderStatus: true, walletBalance: true } });
  }
  return user;
}

export async function getBuilderStatus(req, res) {
  try {
    const user = await refreshBuilderStatus(req.user.id);
    return res.json({ success: true, subscribed: user?.builderStatus === 'ACTIVE', user });
  } catch (error) {
    console.error('[EliteBuilder] Status error:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to load builder subscription status.' });
  }
}

export async function saveBuilderProfile(req, res) {
  try {
    const { languages = [], cvUrl, fieldOfStudy } = req.body;
    if (!Array.isArray(languages) || languages.length === 0) {
      return res.status(400).json({ success: false, message: 'Select at least one interaction language.' });
    }
    const user = await db.user.update({
      where: { id: req.user.id },
      data: { languages: languages.map(String), cvUrl: cvUrl || null, fieldOfStudy: fieldOfStudy || undefined },
      select: { id: true, role: true, languages: true, cvUrl: true, fieldOfStudy: true, builderStatus: true, subscriptionExpiresAt: true },
    });
    return res.json({ success: true, user });
  } catch (error) {
    console.error('[EliteBuilder] Profile error:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to save builder profile.' });
  }
}

export async function startBuilderSubscription(req, res) {
  try {
    const userId = req.user.id;
    const reference = `elite_builder_${userId}_${Date.now()}`;
    const merchantId = process.env.OPAY_MERCHANT_ID;
    const secretKey = process.env.OPAY_SECRET_KEY;
    if (!merchantId || !secretKey || secretKey === 'your_opay_secret_key_here') {
      return res.status(503).json({
        success: false,
        message: 'Elite Builder payments are temporarily unavailable. Please try again later.',
      });
    }

    const response = await fetch(process.env.OPAY_CHECKOUT_URL || 'https://api.opaycheckout.com/api/v1/international/cashier/create', {
      method: 'POST',
      headers: { Authorization: `Bearer ${secretKey}`, MerchantId: merchantId, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reference,
        mchShortName: process.env.OPAY_MERCHANT_NAME || 'LearnLite',
        productName: 'LearnLite Elite Builder Subscription',
        productDesc: '30-day access to instructor gigs and escrow marketplace',
        amount: { total: SUBSCRIPTION_PRICE, currency: 'NGN' },
        returnUrl: process.env.OPAY_RETURN_URL,
        callbackUrl: process.env.OPAY_BUILDER_CALLBACK_URL || process.env.OPAY_CALLBACK_URL,
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || (payload.code && payload.code !== '00000')) {
      return res.status(502).json({ success: false, message: 'OPay subscription checkout could not be created.' });
    }
    return res.json({ success: true, amount: SUBSCRIPTION_PRICE, reference, checkoutUrl: payload.data?.cashierUrl || null });
  } catch (error) {
    console.error('[EliteBuilder] Subscription error:', error.message);
    return res.status(502).json({ success: false, message: 'Unable to initialize Elite Builder payment.' });
  }
}

export async function listBuilderGigs(req, res) {
  try {
    const user = await refreshBuilderStatus(req.user.id);
    if (user?.builderStatus !== 'ACTIVE') return res.status(403).json({ success: false, code: 'BUILDER_SUBSCRIPTION_REQUIRED', message: 'Renew your Elite Builder subscription to access instructor gigs.' });
    const gigs = await db.gigApplication.findMany({ where: { status: 'OPEN' }, orderBy: { createdAt: 'desc' } });
    return res.json({ success: true, gigs });
  } catch (error) {
    console.error('[EliteBuilder] Gig list error:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to load instructor gigs.' });
  }
}

export async function getBuilderWallet(req, res) {
    try {
      const user = await refreshBuilderStatus(req.user.id);
      const deals = await db.gigDeal.findMany({
        where: { builderId: req.user.id },
        orderBy: { updatedAt: 'desc' },
        take: 30,
        select: { id: true, amount: true, escrowStatus: true, createdAt: true, updatedAt: true },
      });
      const pendingEscrow = deals
        .filter((deal) => ['OPEN', 'IN_PROGRESS', 'UNDER_REVIEW'].includes(deal.escrowStatus))
        .reduce((total, deal) => total + Number(deal.amount), 0);
      return res.json({
        success: true,
        status: user?.builderStatus,
        availableBalance: Number(user?.walletBalance || 0),
        pendingEscrow,
        history: deals,
      });
    } catch (error) {
      console.error('[EliteBuilder] Wallet error:', error.message);
      return res.status(500).json({ success: false, message: 'Unable to load builder wallet.' });
  }
}

export async function createInstructorGig(req, res) {
  try {
    if (req.user.role !== 'INSTRUCTOR') return res.status(403).json({ success: false, message: 'Only instructors can publish gigs.' });
    const { title, description, amount } = req.body;
    if (!title || !description || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: 'Title, description, and a valid amount are required.' });
    }
    const gig = await db.gigApplication.create({
      data: { instructorId: req.user.id, builderId: req.user.id, title: String(title).trim(), description: String(description).trim(), amount: Number(amount), status: 'OPEN' },
    });
    return res.status(201).json({ success: true, gig });
  } catch (error) {
    console.error('[EliteBuilder] Gig creation error:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to publish instructor gig.' });
  }
}

export async function applyToGig(req, res) {
  try {
    const user = await refreshBuilderStatus(req.user.id);
    if (user?.builderStatus !== 'ACTIVE') return res.status(403).json({ success: false, code: 'BUILDER_SUBSCRIPTION_REQUIRED', message: 'Renew your subscription before applying for gigs.' });
    const gig = await db.gigApplication.findUnique({ where: { id: req.params.gigId } });
    if (!gig || gig.status !== 'OPEN') return res.status(404).json({ success: false, message: 'This instructor gig is no longer open.' });
    const deal = await db.$transaction(async (tx) => {
      const instructorWallet = await tx.wallet.findUnique({ where: { userId: gig.instructorId } });
      if (!instructorWallet || Number(instructorWallet.royaltiesBalance) < gig.amount) {
        throw new Error('The instructor does not have enough royalty balance to fund this escrow.');
      }
      await tx.wallet.update({
        where: { userId: gig.instructorId },
        data: { royaltiesBalance: { decrement: gig.amount } },
      });
      await tx.gigApplication.update({ where: { id: gig.id }, data: { status: 'IN_PROGRESS', builderId: req.user.id } });
      return tx.gigDeal.create({ data: { instructorId: gig.instructorId, builderId: req.user.id, amount: gig.amount, escrowStatus: 'IN_PROGRESS' } });
    });
    return res.status(201).json({ success: true, deal });
  } catch (error) {
    console.error('[EliteBuilder] Gig application error:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to apply for this gig.' });
  }
}

export async function submitGigMaterials(req, res) {
    try {
      const deal = await db.gigDeal.findUnique({ where: { id: req.params.dealId } });
      if (!deal || deal.builderId !== req.user.id) return res.status(404).json({ success: false, message: 'Gig deal not found.' });
      if (deal.escrowStatus !== 'IN_PROGRESS') return res.status(409).json({ success: false, message: 'This deal is not accepting materials.' });
      const deliveredAssets = req.body.deliveredAssets;
      if (!deliveredAssets) return res.status(400).json({ success: false, message: 'Roadmap or study materials are required.' });
      const updated = await db.gigDeal.update({ where: { id: deal.id }, data: { deliveredAssets, escrowStatus: 'UNDER_REVIEW' } });
      return res.json({ success: true, deal: updated });
    } catch (error) {
      console.error('[EliteBuilder] Material submission error:', error.message);
      return res.status(500).json({ success: false, message: 'Unable to submit materials.' });
    }
  }

export async function approveGigMaterials(req, res) {
    try {
      const deal = await db.gigDeal.findUnique({ where: { id: req.params.dealId } });
      if (!deal || deal.instructorId !== req.user.id) return res.status(404).json({ success: false, message: 'Gig deal not found.' });
      if (deal.escrowStatus !== 'UNDER_REVIEW') return res.status(409).json({ success: false, message: 'This deal is not under review.' });
      const updated = await db.$transaction(async (tx) => {
        await tx.user.update({ where: { id: deal.builderId }, data: { walletBalance: { increment: deal.amount } } });
        return tx.gigDeal.update({ where: { id: deal.id }, data: { escrowStatus: 'COMPLETED' } });
      });
      return res.json({ success: true, deal: updated, publishUnlocked: true });
    } catch (error) {
      console.error('[EliteBuilder] Material approval error:', error.message);
      return res.status(500).json({ success: false, message: 'Unable to release escrow funds.' });
  }
}
