// const jwt = require('jsonwebtoken');
// const User = require('../models/User');

// const auth = async (req, res, next) => {
//   try {
//     const token = req.header('Authorization')?.replace('Bearer ', '');

//     if (!token) {
//       return res.status(401).json({ success: false, message: 'No authentication token, access denied' });
//     }

//     const decoded = jwt.verify(token, process.env.JWT_SECRET);
//     const user = await User.findById(decoded.id).select('-password');

//     if (!user) {
//       return res.status(401).json({ success: false, message: 'Token is valid but user no longer exists' });
//     }

//     if (!user.isActive) {
//       return res.status(401).json({ success: false, message: 'User account is deactivated' });
//     }

//     req.user = user;
//     next();
//   } catch (error) {
//     res.status(401).json({ success: false, message: 'Invalid authentication token' });
//   }
// };

// const adminOnly = (req, res, next) => {
//   if (req.user.role !== 'admin') {
//     return res.status(403).json({ success: false, message: 'Admin access required' });
//   }
//   next();
// };

// const pharmacyOnly = (req, res, next) => {
//   if (req.user.role !== 'pharmacy' && req.user.role !== 'admin') {
//     return res.status(403).json({ success: false, message: 'Pharmacy access required' });
//   }
//   next();
// };

// module.exports = { auth, adminOnly, pharmacyOnly };
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const auth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    // 1. Check header exists
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'No authentication token, access denied'
      });
    }

    // 2. Extract token
    const token = authHeader.split(' ')[1];

    // 3. Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 4. Find user
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found or deleted'
      });
    }

    // 5. Check active status
    if (user.isActive === false) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated'
      });
    }

    // 6. Attach user to request
    req.user = user;

    next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token'
    });
  }
};

// ================= ADMIN ONLY =================
const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Admin access required'
    });
  }
  next();
};

// ================= PHARMACY ONLY =================
const pharmacyOnly = (req, res, next) => {
  if (!req.user || (req.user.role !== 'pharmacy' && req.user.role !== 'admin')) {
    return res.status(403).json({
      success: false,
      message: 'Pharmacy access required'
    });
  }
  next();
};

module.exports = { auth, adminOnly, pharmacyOnly };