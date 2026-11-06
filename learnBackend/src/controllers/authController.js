import { OAuth2Client } from 'google-auth-library';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';

const prisma = new PrismaClient();
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// 1. Helper function for 10-minute JWT creation
export function generateToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '10m' } // Expires in strictly 10 minutes
  );
}

// 2. Google OAuth Login Controller
export const googleLogin = async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ success: false, message: 'Google ID token is required.' });
    }

    // Verify token with Google
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const { email, name, picture, sub: googleId } = payload;

    // Find existing user by googleId or email, or create a new user
    let user = await prisma.user.findFirst({
      where: {
        OR: [{ googleId }, { email }],
      },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          fullName: name,
          googleId,
          avatarUrl: picture,
          // Keep the role-selection step explicit for first-time users.
          role: 'STUDENT',
        },
      });
    } else if (!user.googleId) {
      // Link Google ID if user previously registered with email/password
      user = await prisma.user.update({
        where: { id: user.id },
        data: { googleId, avatarUrl: picture },
      });
    }

    // Generate 10-minute JWT
    const jwtToken = generateToken(user);

    // Determine onboarding completion status
    const hasCompletedOnboarding = Boolean(user.fieldOfStudy);
    // Older accounts may have received the schema default LEARNER before
    // completing the explicit role-selection step.
    const roleForOnboarding = !hasCompletedOnboarding && user.role === 'LEARNER'
      ? 'STUDENT'
      : user.role;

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
    console.error('Google Auth Error:', error.message);
    return res.status(401).json({
      success: false,
      message: 'Google authentication failed on server.',
      error: error.message,
    });
  }
};