const express = require('express');
const User = require('../models/User');
const Prescription = require('../models/Prescription');
const Subscription = require('../models/Subscription');
const Order = require('../models/Order');
const Pharmacy = require('../models/Pharmacy');
const { auth, adminOnly } = require('../middleware/auth');
const router = express.Router();

// @route   GET /api/dashboard/stats
// @desc    Get admin dashboard statistics
// @access  Admin
router.get('/stats', auth, adminOnly, async (req, res) => {
  try {
    const totalPatients = await User.countDocuments({ role: 'patient' });
    const totalPharmacies = await Pharmacy.countDocuments();
    const totalPrescriptions = await Prescription.countDocuments();
    const totalSubscriptions = await Subscription.countDocuments();
    const activeSubscriptions = await Subscription.countDocuments({ status: 'active' });
    const totalOrders = await Order.countDocuments();
    const pendingOrders = await Order.countDocuments({ status: 'pending' });

    // Monthly growth
    const lastMonth = new Date();
    lastMonth.setMonth(lastMonth.getMonth() - 1);

    const newPatientsThisMonth = await User.countDocuments({ 
      role: 'patient', 
      createdAt: { $gte: lastMonth } 
    });

    const newSubscriptionsThisMonth = await Subscription.countDocuments({ 
      createdAt: { $gte: lastMonth } 
    });

    // Revenue estimate (based on subscriptions)
    const revenueData = await Subscription.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    const estimatedMonthlyRevenue = revenueData[0]?.total || 0;

    res.json({
      success: true,
      data: {
        totalPatients,
        totalPharmacies,
        totalPrescriptions,
        totalSubscriptions,
        activeSubscriptions,
        totalOrders,
        pendingOrders,
        newPatientsThisMonth,
        newSubscriptionsThisMonth,
        estimatedMonthlyRevenue,
        commissionEstimate: estimatedMonthlyRevenue * 0.1 // 10% commission
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @route   GET /api/dashboard/recent-activity
// @desc    Get recent activity feed
// @access  Admin
router.get('/recent-activity', auth, adminOnly, async (req, res) => {
  try {
    const recentOrders = await Order.find()
      .populate('patient', 'name phone')
      .populate('pharmacy', 'name')
      .limit(10)
      .sort({ createdAt: -1 });

    const recentSubscriptions = await Subscription.find()
      .populate('patient', 'name')
      .populate('pharmacy', 'name')
      .limit(10)
      .sort({ createdAt: -1 });

    const recentPrescriptions = await Prescription.find()
      .populate('patient', 'name')
      .limit(10)
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: {
        recentOrders,
        recentSubscriptions,
        recentPrescriptions
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @route   GET /api/dashboard/pharmacy-performance
// @desc    Get pharmacy performance metrics
// @access  Admin
router.get('/pharmacy-performance', auth, adminOnly, async (req, res) => {
  try {
    const performance = await Pharmacy.aggregate([
      {
        $lookup: {
          from: 'orders',
          localField: '_id',
          foreignField: 'pharmacy',
          as: 'orders'
        }
      },
      {
        $project: {
          name: 1,
          totalOrders: { $size: '$orders' },
          completedOrders: {
            $size: {
              $filter: {
                input: '$orders',
                as: 'order',
                cond: { $eq: ['$$order.status', 'delivered'] }
              }
            }
          },
          revenue: {
            $sum: {
              $map: {
                input: '$orders',
                as: 'order',
                in: '$$order.totalAmount'
              }
            }
          }
        }
      },
      { $sort: { totalOrders: -1 } }
    ]);

    res.json({ success: true, data: performance });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
