const express = require('express');
const Subscription = require('../models/Subscription');
const Prescription = require('../models/Prescription');
const Pharmacy = require('../models/Pharmacy');
const { auth } = require('../middleware/auth');

const router = express.Router();


// ===============================
// 🟢 CREATE SUBSCRIPTION
// ===============================
router.post('/', auth, async (req, res) => {
  try {
    const {
      prescriptionId,
      pharmacyId,
      frequency,
      deliveryAddress,
      paymentMethod
    } = req.body;

    const prescription = await Prescription.findById(prescriptionId);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    // FIXED AUTH CHECK
    if (
      prescription.patient.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    if (prescription.status !== 'verified') {
      return res.status(400).json({
        success: false,
        message: 'Prescription must be verified first'
      });
    }

    const pharmacy = await Pharmacy.findById(pharmacyId);

    if (!pharmacy || !pharmacy.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Pharmacy not found or inactive'
      });
    }

    // ===============================
    // FIX: medications mapping (schema aligned)
    // ===============================
    const medications = prescription.medications.map(med => ({
      medicationId: med._id,
      name: med.name,
      dosage: med.dosage,
      quantity: med.quantity,
      price: med.price || 0
    }));

    // FIX: total calculation safe
    const totalAmount = medications.reduce(
      (sum, med) => sum + (med.price * med.quantity),
      0
    );

    // ===============================
    // NEXT DELIVERY DATE
    // ===============================
    const nextDeliveryDate = new Date();

    switch (frequency) {
      case 'weekly':
        nextDeliveryDate.setDate(nextDeliveryDate.getDate() + 7);
        break;

      case 'biweekly':
        nextDeliveryDate.setDate(nextDeliveryDate.getDate() + 14);
        break;

      case 'bimonthly':
        nextDeliveryDate.setMonth(nextDeliveryDate.getMonth() + 2);
        break;

      default:
        nextDeliveryDate.setMonth(nextDeliveryDate.getMonth() + 1);
    }

    const subscription = await Subscription.create({
      patient: req.user._id,
      prescription: prescriptionId,
      pharmacy: pharmacyId,

      medications,
      frequency: frequency || 'monthly',

      nextDeliveryDate,

      deliveryAddress:
        deliveryAddress || req.user.address || {},

      totalAmount,

      paymentMethod: paymentMethod || 'cod'
    });

    // FIX: correct status update (prescription schema mismatch safe)
    prescription.status = 'active';
    await prescription.save();

    res.status(201).json({
      success: true,
      data: subscription
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🔵 GET ALL SUBSCRIPTIONS
// ===============================
router.get('/', auth, async (req, res) => {
  try {
    const query = {};

    // FIXED ROLE FILTERING
    if (req.user.role === 'patient') {
      query.patient = req.user._id;
    }

    const { status, page = 1, limit = 10 } = req.query;

    if (status) query.status = status;

    const subscriptions = await Subscription.find(query)
      .populate('patient', 'name phone')
      .populate('pharmacy', 'name phone address')
      .populate('prescription', 'imageUrl doctorName')
      .limit(Number(limit))
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const count = await Subscription.countDocuments(query);

    res.json({
      success: true,
      count: subscriptions.length,
      total: count,
      totalPages: Math.ceil(count / limit),
      currentPage: Number(page),
      data: subscriptions
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🟡 GET SINGLE SUBSCRIPTION
// ===============================
router.get('/:id', auth, async (req, res) => {
  try {
    const subscription = await Subscription.findById(req.params.id)
      .populate('patient', 'name phone address')
      .populate('pharmacy', 'name phone address licenseNumber')
      .populate('prescription', 'imageUrl medications doctorName');

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Subscription not found'
      });
    }

    // FIXED AUTH CHECK
    if (
      req.user.role !== 'admin' &&
      subscription.patient.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    res.json({
      success: true,
      data: subscription
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🟠 PAUSE
// ===============================
router.put('/:id/pause', auth, async (req, res) => {
  try {
    const subscription = await Subscription.findById(req.params.id);

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Subscription not found'
      });
    }

    if (
      subscription.patient.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    subscription.status = 'paused';
    subscription.updatedAt = Date.now();

    await subscription.save();

    res.json({
      success: true,
      data: subscription
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🟢 RESUME
// ===============================
router.put('/:id/resume', auth, async (req, res) => {
  try {
    const subscription = await Subscription.findById(req.params.id);

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Subscription not found'
      });
    }

    if (
      subscription.patient.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    subscription.status = 'active';
    subscription.updatedAt = Date.now();

    await subscription.save();

    res.json({
      success: true,
      data: subscription
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🔴 CANCEL
// ===============================
router.put('/:id/cancel', auth, async (req, res) => {
  try {
    const subscription = await Subscription.findById(req.params.id);

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Subscription not found'
      });
    }

    if (
      subscription.patient.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    subscription.status = 'cancelled';
    subscription.updatedAt = Date.now();

    await subscription.save();

    res.json({
      success: true,
      message: 'Subscription cancelled',
      data: subscription
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;