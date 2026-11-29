import db from '../config/db.js';
import { verifyOpaySignature } from '../utils/opayAuth.js';
import { logOpayWebhook } from '../services/opayService.js';

export const handleOpayDepositWebhook = async (req, res) => {
  try {
    const signature = req.headers['authorization'] || req.headers['x-opay-signature'];
    const payload = req.body;

    if (!verifyOpaySignature(payload, signature, process.env.OPAY_SECRET_KEY)) {
      return res.status(401).json({ code: '00001', message: 'Invalid signature' });
    }

    const { outOrderNo, amount, status } = payload;
    logOpayWebhook(outOrderNo, payload);
    if (!outOrderNo || !amount) {
      return res.status(400).json({ code: '00001', message: 'Missing payment reference or amount' });
    }

    if (status === 'SUCCESS') {
      const isProSubscription = outOrderNo.startsWith('pro_');
      const isEliteBuilderSubscription = outOrderNo.startsWith('elite_builder_') || outOrderNo.startsWith('eb_');
      const referenceParts = outOrderNo.split('_');
      let userId = isEliteBuilderSubscription
        ? (referenceParts.length >= 3 ? referenceParts[2] : referenceParts[1])
        : (isProSubscription || outOrderNo.startsWith('deposit_') || outOrderNo.startsWith('dep_'))
          ? referenceParts[1]
        : null;
      const nairaAmount = Number(amount?.total || amount);

      // Pre-check transaction ledger to resolve userId if needed
      const existingLedger = await db.walletLedger.findUnique({
        where: { reference: outOrderNo },
        include: { wallet: true }
      });
      if (existingLedger?.wallet?.userId) {
        userId = existingLedger.wallet.userId;
      }
      if (!userId || !Number.isFinite(nairaAmount) || nairaAmount <= 0) {
        return res.status(400).json({ code: '00001', message: 'Invalid payment payload' });
      }
      if (isProSubscription && nairaAmount !== 2000) {
        return res.status(400).json({ code: '00001', message: 'Invalid Pro subscription amount' });
      }
      if (isEliteBuilderSubscription && nairaAmount !== 5000) {
        return res.status(400).json({ code: '00001', message: 'Invalid Elite Builder subscription amount' });
      }
      const tokensToMint = Math.floor(nairaAmount);

      await db.$transaction(async (tx) => {
        const existingTx = await tx.walletLedger.findUnique({ where: { reference: outOrderNo } });
        if (existingTx?.status === 'COMPLETED') return;

        const wallet = await tx.wallet.upsert({
          where: { userId },
          update: {},
          create: { userId }
        });

        if (isProSubscription || isEliteBuilderSubscription) {
          const expiresAt = new Date();
          expiresAt.setDate(expiresAt.getDate() + 30);
          await tx.user.update({
            where: { id: userId },
            data: isEliteBuilderSubscription
              ? { role: 'ELITE_BUILDER', requestedRole: null, builderStatus: 'ACTIVE', subscriptionExpiresAt: expiresAt }
              : { isPro: true, proActivatedAt: new Date(), proExpiresAt: expiresAt }
          });
          await tx.walletLedger.upsert({
            where: { reference: outOrderNo },
            update: { status: 'COMPLETED', nairaValue: nairaAmount, type: 'PRO_SUBSCRIPTION', tokenAmount: 0 },
            create: {
              walletId: wallet.id,
              tokenAmount: 0,
              nairaValue: nairaAmount,
              type: 'PRO_SUBSCRIPTION',
              reference: outOrderNo,
              status: 'COMPLETED',
              description: isEliteBuilderSubscription
                ? 'LearnLite Elite Builder monthly subscription'
                : 'LearnLite Pro monthly subscription'
            }
          });
          const pool = await tx.royaltyPool.upsert({
            where: { id: 'royalty-pool' },
            update: { balance: { increment: nairaAmount } },
            create: { id: 'royalty-pool', balance: nairaAmount }
          });
          await tx.royaltyLedger.create({
            data: {
              poolId: pool.id,
              amount: nairaAmount,
              source: 'PRO_SUBSCRIPTION',
              reference: outOrderNo,
              description: 'LearnLite Pro subscription contribution'
            }
          });
        } else {
          await tx.wallet.update({ where: { userId }, data: { balance: { increment: tokensToMint } } });
          await tx.walletLedger.upsert({
            where: { reference: outOrderNo },
            update: { status: 'COMPLETED', nairaValue: nairaAmount, type: 'DEPOSIT', tokenAmount: tokensToMint },
            create: {
              walletId: wallet.id,
              tokenAmount: tokensToMint,
              nairaValue: nairaAmount,
              type: 'DEPOSIT',
              reference: outOrderNo,
              status: 'COMPLETED'
            }
          });
        }
      });
    }

    return res.status(200).json({ code: '00000', message: 'SUCCESS' });
  } catch (error) {
    console.error('[OPay webhook] Failed to process deposit:', error.message);
    return res.status(500).json({ code: '00001', message: 'Webhook Error' });
  }
};
