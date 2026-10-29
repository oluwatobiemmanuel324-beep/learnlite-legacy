import db from '../config/db.js';
import { verifyOpaySignature } from '../utils/opayAuth.js';

export const handleOpayDepositWebhook = async (req, res) => {
  try {
    const signature = req.headers['authorization'] || req.headers['x-opay-signature'];
    const payload = req.body;

    if (!verifyOpaySignature(payload, signature, process.env.OPAY_SECRET_KEY)) {
      return res.status(401).json({ code: '00001', message: 'Invalid signature' });
    }

    const { outOrderNo, amount, status } = payload;
    if (status === 'SUCCESS') {
      const userId = outOrderNo.split('_')[1];
      const nairaAmount = parseFloat(amount);
      const tokensToMint = Math.floor(nairaAmount);

      await db.$transaction(async (tx) => {
        const existingTx = await tx.walletLedger.findUnique({ where: { reference: outOrderNo } });
        if (existingTx) return;

        const wallet = await tx.wallet.findUnique({ where: { userId } });
        if (!wallet) return;

        await tx.wallet.update({ where: { userId }, data: { balance: { increment: tokensToMint } } });
        await tx.walletLedger.create({
          data: { walletId: wallet.id, tokenAmount: tokensToMint, nairaValue: nairaAmount, type: 'DEPOSIT', reference: outOrderNo, status: 'COMPLETED' },
        });
      });
    }

    return res.status(200).json({ code: '00000', message: 'SUCCESS' });
  } catch (error) {
    return res.status(500).json({ code: '00001', message: 'Webhook Error' });
  }
};
