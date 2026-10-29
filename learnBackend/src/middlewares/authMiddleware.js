import jwt from 'jsonwebtoken';

export const protect = (req, res, next) => {
  // 1. Extract Bearer token from headers
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized access. No token provided.'
    });
  }

  // 2. Fallback check for JWT_SECRET
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.error('CRITICAL: JWT_SECRET environment variable is missing.');
    return res.status(500).json({
      success: false,
      message: 'Server authentication configuration error.'
    });
  }

  try {
    // 3. Verify token signature and expiration
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    next();
  } catch (err) {
    // 4. Handle specific 10-minute timeout expiration
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_EXPIRED',
        message: 'Session expired due to 10 minutes of inactivity. Please log in again.'
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Invalid or corrupted authorization token.'
    });
  }
};