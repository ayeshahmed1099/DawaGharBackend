const express = require('express');
const User = require('../models/User');
const Prescription = require('../models/Prescription');
const Subscription = require('../models/Subscription');
const Order = require('../models/Order');
const { auth, adminOnly } = require('../middleware/auth');

const router = express.Router();


// ==========================
// GET ALL PATIENTS (ADMIN)
// ==========================
router.get('/', auth, adminOnly, async (req, res) => {
  try {
    const { page = 1, limit = 20, search, isActive } = req.query;

    const query = { role: 'patient' };

    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } }
      ];
    }

    const patients = await User.find(query)
      .select('-password')
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const total = await User.countDocuments(query);

    res.json({
      success: true,
      count: patients.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: Number(page),
      data: patients
    });

  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


// ==========================
// GET SINGLE PATIENT DETAIL
// ==========================
router.get('/:id', auth, async (req, res) => {
  try {
    const patientId = req.params.id;

    // access check
    if (req.user.role !== 'admin' && req.user._id.toString() !== patientId) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const patient = await User.findById(patientId).select('-password');

    if (!patient || patient.role !== 'patient') {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    const prescriptions = await Prescription.find({ patient: patientId })
      .sort({ createdAt: -1 });

    const subscriptions = await Subscription.find({ patient: patientId })
      .populate('pharmacy', 'name phone address')
      .sort({ createdAt: -1 });

    const orders = await Order.find({ patient: patientId })
      .populate('pharmacy', 'name')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: {
        patient,
        prescriptions,
        subscriptions,
        orders
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


// ==========================
// PATIENT DASHBOARD STATS
// ==========================
router.get('/:id/dashboard', auth, async (req, res) => {
  try {
    const patientId = req.params.id;

    if (req.user.role !== 'admin' && req.user._id.toString() !== patientId) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const activeSubscriptions = await Subscription.countDocuments({
      patient: patientId,
      status: 'active'
    });

    const totalOrders = await Order.countDocuments({
      patient: patientId
    });

    const pendingPrescriptions = await Prescription.countDocuments({
      patient: patientId,
      status: 'pending'
    });

    const latestSubscription = await Subscription.findOne({
      patient: patientId,
      status: 'active'
    })
      .populate('pharmacy', 'name')
      .sort({ nextDeliveryDate: 1 });

    res.json({
      success: true,
      data: {
        activeSubscriptions,
        totalOrders,
        pendingPrescriptions,
        upcomingDelivery: latestSubscription || null,
        healthStatus: "good"
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;