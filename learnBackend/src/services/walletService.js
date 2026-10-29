import db from '../config/db.js';

export const executeP2PGift = async (senderId, recipientId, tokenAmount, giftNote) => {
  return await db.$transaction(async (tx) => {
    const senderWallet = await tx.wallet.findUnique({ where: { userId: senderId } });
    if (!senderWallet || senderWallet.balance < tokenAmount) {
      throw new Error('Insufficient LiteCoins balance for gift.');
    }

    const recipientWallet = await tx.wallet.findUnique({ where: { userId: recipientId } });
    if (!recipientWallet) throw new Error('Recipient wallet not found.');

    await tx.wallet.update({
      where: { userId: senderId },
      data: { balance: { decrement: tokenAmount } },
    });

    await tx.walletLedger.create({
      data: {
        walletId: senderWallet.id,
        tokenAmount: -tokenAmount,
        type: 'GIFT_SENT',
        description: `Gifted ${tokenAmount} LiteCoins`,
      },
    });

    await tx.wallet.update({
      where: { userId: recipientId },
      data: { balance: { increment: tokenAmount } },
    });

    await tx.walletLedger.create({
      data: {
        walletId: recipientWallet.id,
        tokenAmount: tokenAmount,
        type: 'GIFT_RECEIVED',
        description: `Received ${tokenAmount} LiteCoins`,
      },
    });

    return await tx.p2PGift.create({
      data: { senderId, recipientId, amount: tokenAmount, message: giftNote || null },
    });
  });
};

export const contributeToThriftPool = async (userId, groupId, tokenAmount) => {
  return await db.$transaction(async (tx) => {
    const userWallet = await tx.wallet.findUnique({ where: { userId } });
    if (!userWallet || userWallet.balance < tokenAmount) {
      throw new Error('Insufficient LiteCoins balance to contribute.');
    }

    let classWallet = await tx.classWallet.findUnique({ where: { groupId } });
    if (!classWallet) {
      classWallet = await tx.classWallet.create({ data: { groupId, balance: 0 } });
    }

    await tx.wallet.update({
      where: { userId },
      data: { balance: { decrement: tokenAmount } },
    });

    await tx.walletLedger.create({
      data: {
        walletId: userWallet.id,
        tokenAmount: -tokenAmount,
        type: 'THRIFT_CONTRIBUTION',
        description: `Contributed ${tokenAmount} LiteCoins to Class Pool`,
      },
    });

    await tx.classWallet.update({
      where: { id: classWallet.id },
      data: { balance: { increment: tokenAmount } },
    });

    return await tx.thriftContribution.create({
      data: { classWalletId: classWallet.id, userId, amount: tokenAmount },
    });
  });
};
