/**
 * CoinService — Internal Coin Economy for LearnLite Marketplace
 *
 * Economy Anchor:
 *   - 1,000 Royalties = 1 Coin
 *   - 10 Royalties  = ₦100
 *   ∴  1 Coin       = ₦10,000 value anchor
 */

import db from '../config/db.js';

export const ROYALTIES_PER_COIN = 1000;
export const NAIRA_PER_10_ROYALTIES = 100;
export const NAIRA_PER_COIN = (ROYALTIES_PER_COIN / 10) * NAIRA_PER_10_ROYALTIES; // ₦10,000

/**
 * Convert Naira to Royalties
 */
export function nairaToRoyalties(naira) {
  return Math.floor((naira / NAIRA_PER_10_ROYALTIES) * 10);
}

/**
 * Convert Royalties to Coins (integer, floor)
 */
export function royaltiesToCoins(royalties) {
  return Math.floor(royalties / ROYALTIES_PER_COIN);
}

/**
 * Convert Coins to Naira
 */
export function coinsToNaira(coins) {
  return coins * NAIRA_PER_COIN;
}

/**
 * Purchase coins with Naira balance from wallet.
 * Each ₦10,000 in wallet balance buys 1 Coin.
 */
export async function purchaseCoinsFromWallet(userId, coinsToBuy) {
  const nairaRequired = coinsToNaira(coinsToBuy);
  const royaltiesRequired = coinsToBuy * ROYALTIES_PER_COIN;

  const result = await db.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new Error('Wallet not found.');
    if (wallet.balance < nairaRequired) {
      throw new Error(`Insufficient wallet balance. Need ₦${nairaRequired.toLocaleString()}.`);
    }

    const updated = await tx.wallet.update({
      where: { userId },
      data: {
        balance: { decrement: nairaRequired },
        coinBalance: { increment: coinsToBuy },
      },
    });

    const reference = `coin_purchase_${userId}_${Date.now()}`;
    await tx.walletLedger.create({
      data: {
        walletId: wallet.id,
        tokenAmount: -nairaRequired,
        nairaValue: nairaRequired,
        type: 'COIN_PURCHASE',
        status: 'COMPLETED',
        reference,
        description: `Purchased ${coinsToBuy} Coin(s) for ₦${nairaRequired.toLocaleString()}`,
      },
    });

    await tx.coinTransaction.create({
      data: {
        userId,
        amount: coinsToBuy,
        type: 'COIN_PURCHASE',
        status: 'COMPLETED',
        reference,
        description: `Bought ${coinsToBuy} Coin(s) from wallet balance`,
      },
    });

    return updated;
  });

  return result;
}

/**
 * Deduct coins from a learner's wallet for marketplace access.
 * Returns true on success, throws on insufficient balance.
 */
export async function spendCoins(userId, coinAmount, description, recipientId = null, txType = 'ROADMAP_PURCHASE') {
  return db.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new Error('Wallet not found.');
    if (wallet.coinBalance < coinAmount) {
      throw new Error(`Insufficient coins. You have ${wallet.coinBalance} Coin(s), need ${coinAmount}.`);
    }

    await tx.wallet.update({
      where: { userId },
      data: { coinBalance: { decrement: coinAmount } },
    });

    const reference = `spend_${txType.toLowerCase()}_${userId}_${Date.now()}`;
    await tx.coinTransaction.create({
      data: {
        userId,
        recipientId,
        amount: -coinAmount,
        type: txType,
        status: 'COMPLETED',
        reference,
        description,
      },
    });

    // Credit coins to recipient (instructor) if specified
    if (recipientId) {
      await tx.wallet.update({
        where: { userId: recipientId },
        data: { coinBalance: { increment: coinAmount } },
      });
      const inRef = `recv_${txType.toLowerCase()}_${recipientId}_${Date.now()}`;
      await tx.coinTransaction.create({
        data: {
          userId: recipientId,
          recipientId: null,
          amount: coinAmount,
          type: 'TRANSFER',
          status: 'COMPLETED',
          reference: inRef,
          description: `Received ${coinAmount} Coin(s): ${description}`,
        },
      });
    }

    return true;
  });
}

/**
 * Disburse TikTok-style creator royalties from the Royalty Pool.
 * Called by the cron-job engagement scorer.
 */
export async function disburseRoyalties(instructorId, royaltyAmount, source, reference) {
  return db.$transaction(async (tx) => {
    const pool = await tx.royaltyPool.findUnique({ where: { id: 'royalty-pool' } });
    if (!pool || pool.balance < royaltyAmount) {
      throw new Error('Royalty Pool has insufficient balance for this disbursement.');
    }

    await tx.royaltyPool.update({
      where: { id: 'royalty-pool' },
      data: { balance: { decrement: royaltyAmount } },
    });

    await tx.royaltyLedger.create({
      data: {
        poolId: pool.id,
        amount: -royaltyAmount,
        source: `DISBURSE_${source}`,
        reference,
        description: `Royalty disbursement to instructor ${instructorId}`,
      },
    });

    await tx.wallet.upsert({
      where: { userId: instructorId },
      update: { royaltiesBalance: { increment: royaltyAmount } },
      create: { userId: instructorId, royaltiesBalance: royaltyAmount },
    });

    const coinsDue = royaltiesToCoins(royaltyAmount);
    if (coinsDue > 0) {
      await tx.wallet.update({
        where: { userId: instructorId },
        data: {
          royaltiesBalance: { decrement: coinsDue * ROYALTIES_PER_COIN },
          coinBalance: { increment: coinsDue },
        },
      });
    }

    await tx.coinTransaction.create({
      data: {
        userId: instructorId,
        amount: royaltyAmount,
        type: 'TIKTOK_REWARD',
        status: 'COMPLETED',
        reference,
        description: `Royalty reward: ${royaltyAmount} royalties (${coinsDue} coins auto-converted)`,
      },
    });

    return { royaltyAmount, coinsDue };
  });
}

/**
 * Run the TikTok-style engagement scoring algorithm and disburse royalties.
 * Score = completionRate * 50 + groupActivity * 30 + roadmapAccesses * 20
 */
export async function runEngagementScoringCron() {
  try {
    const instructors = await db.user.findMany({
      where: {
        role: 'INSTRUCTOR',
        instructorGroup: { isNot: null },
      },
      include: {
        instructorRoadmaps: {
          where: { status: 'APPROVED' },
          include: { accesses: { select: { isCompleted: true, progress: true } } },
        },
        instructorGroup: {
          include: { _count: { select: { members: true, messages: true } } },
        },
      },
    });

    for (const instructor of instructors) {
      const totalAccesses = instructor.instructorRoadmaps.reduce(
        (sum, r) => sum + r.accesses.length, 0
      );
      const totalCompletions = instructor.instructorRoadmaps.reduce(
        (sum, r) => sum + r.accesses.filter((a) => a.isCompleted).length, 0
      );
      const completionRate = totalAccesses > 0 ? totalCompletions / totalAccesses : 0;
      const groupMembers = instructor.instructorGroup?._count?.members || 0;
      const groupMessages = instructor.instructorGroup?._count?.messages || 0;

      const score = Math.round(
        completionRate * 500 + groupMembers * 10 + groupMessages * 2 + totalAccesses * 5
      );

      if (score <= 0) continue;

      const ref = `tiktok_reward_${instructor.id}_${Date.now()}`;
      try {
        await disburseRoyalties(instructor.id, score, 'TIKTOK_ALGORITHM', ref);

        if (instructor.instructorGroup) {
          await db.instructorGroup.update({
            where: { id: instructor.instructorGroup.id },
            data: { activityScore: score },
          });
        }
        console.log(`[CoinService] Engagement reward: ${instructor.fullName} => ${score} royalties`);
      } catch (disbErr) {
        console.warn(`[CoinService] Royalty disbursement skipped for ${instructor.id}:`, disbErr.message);
      }
    }
  } catch (err) {
    console.error('[CoinService] Engagement scoring cron failed:', err.message);
  }
}

