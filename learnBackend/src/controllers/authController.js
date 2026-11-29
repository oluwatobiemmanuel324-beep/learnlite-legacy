import { OAuth2Client } from 'google-auth-library';
import prisma from '../config/db.js';
import jwt from 'jsonwebtoken';

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// 1. Helper function for JWT creation
export function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      userId: user.id, // For backward compatibility with routes expecting userId
      email: user.email,
      role: user.role,
      adminRole: user.adminRole || 'NONE',
    },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );
}

// 2. Google OAuth Login Controller with Timing & Timeout Guarantees
export const googleLogin = async (req, res) => {
  const reqStart = Date.now();
  console.time('[Auth] googleLogin-total');

  try {
    const { token } = req.body || {};

    if (!token) {
      console.timeEnd('[Auth] googleLogin-total');
      return res.status(400).json({ success: false, message: 'Google ID token is required.' });
    }

    // Step A: Verify token with Google (with 10-second timeout safeguard)
    console.time('[Auth] google-verifyIdToken');
    const verifyPromise = client.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Google OAuth token verification timed out (10s)')), 10000)
    );

    const ticket = await Promise.race([verifyPromise, timeoutPromise]);
    console.timeEnd('[Auth] google-verifyIdToken');

    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      console.timeEnd('[Auth] googleLogin-total');
      return res.status(400).json({ success: false, message: 'Invalid Google token payload.' });
    }

    const { email, name, picture, sub: googleId } = payload;
    console.log(`[Auth] Authenticating: ${email} (googleId: ${googleId}) [elapsed: ${Date.now() - reqStart}ms]`);

    // Step B: Find existing user by googleId or email
    console.time('[Auth] db-findUser');
    let user = await prisma.user.findFirst({
      where: {
        OR: [{ googleId }, { email }],
      },
    });
    console.timeEnd('[Auth] db-findUser');

    // Step C: Create new user or link Google ID
    if (!user) {
      console.time('[Auth] db-createUser');
      try {
        user = await prisma.user.create({
          data: {
            email,
            fullName: name || email.split('@')[0],
            googleId,
            avatarUrl: picture,
            // Explicit role-selection for first-time users
            role: 'STUDENT',
          },
        });
      } catch (createErr) {
        if (createErr.code === 'P2002') {
          // Concurrent registration edge case: fetch newly created user
          user = await prisma.user.findFirst({
            where: {
              OR: [{ googleId }, { email }],
            },
          });
        } else {
          console.timeEnd('[Auth] db-createUser');
          throw createErr;
        }
      }
      console.timeEnd('[Auth] db-createUser');
    } else if (!user.googleId) {
      console.time('[Auth] db-linkGoogleId');
      // Link Google ID if user previously registered with email
      user = await prisma.user.update({
        where: { id: user.id },
        data: { googleId, avatarUrl: picture || user.avatarUrl },
      });
      console.timeEnd('[Auth] db-linkGoogleId');
    }

    // Step D: Generate JWT
    console.time('[Auth] generateToken');
    const jwtToken = generateToken(user);
    console.timeEnd('[Auth] generateToken');

    // Step E: Determine onboarding status & role
    const hasCompletedOnboarding = typeof user.hasCompletedOnboarding === 'boolean'
      ? user.hasCompletedOnboarding
      : Boolean(user.fieldOfStudy);

    const roleForOnboarding = !hasCompletedOnboarding && user.role === 'LEARNER'
      ? 'STUDENT'
      : user.role;

    console.timeEnd('[Auth] googleLogin-total');
    console.log(`[Auth] Login successful for ${user.email} in ${Date.now() - reqStart}ms`);

    // Return immediate response (never block on non-critical tasks)
    return res.status(200).json({
      success: true,
      message: 'Google authentication successful',
      token: jwtToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        role: roleForOnboarding,
        adminRole: user.adminRole || 'NONE',
        honorCertStatus: user.honorCertStatus || 'NONE',
        honorTitle: user.honorTitle || null,
        honorAwardedAt: user.honorAwardedAt || null,
        requestedRole: user.requestedRole,
        builderStatus: user.builderStatus,
        subscriptionExpiresAt: user.subscriptionExpiresAt,
        languages: user.languages,
        cvUrl: user.cvUrl,
        fieldOfStudy: user.fieldOfStudy,
        hasCompletedOnboarding,
      },
    });
  } catch (error) {
    console.timeEnd('[Auth] googleLogin-total');
    console.error(`[Auth] Login failed after ${Date.now() - reqStart}ms:`, error.message);
    return res.status(401).json({
      success: false,
      message: error.message?.includes('timed out')
        ? 'Authentication service timed out. Please try again.'
        : 'Google authentication failed on server.',
      error: error.message,
    });
  }
};
