const express = require('express');
const Order = require('../models/Order');
const Subscription = require('../models/Subscription');
const Pharmacy = require('../models/Pharmacy');
const { auth, adminOnly, pharmacyOnly } = require('../middleware/auth');

const router = express.Router();


// ===============================
// 🟢 CREATE ORDER (FROM SUBSCRIPTION)
// ===============================
router.post('/', auth, async (req, res) => {
  try {
    const { subscriptionId } = req.body;

    const subscription = await Subscription.findById(subscriptionId)
      .populate('pharmacy')
      .populate('patient');

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Subscription not found'
      });
    }

    if (subscription.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Subscription is not active'
      });
    }

    // ✅ FIX: new subscription schema uses "medications"
    const items = subscription.medications.map(med => ({
      medicationName: med.name,
      dosage: med.dosage,
      quantity: med.quantity,
      unitPrice: med.price,
      totalPrice: med.price * med.quantity
    }));

    const order = await Order.create({
      subscription: subscription._id,
      patient: subscription.patient._id,
      pharmacy: subscription.pharmacy._id,

      items,

      deliveryAddress: subscription.deliveryAddress,
      totalAmount: subscription.totalAmount,

      paymentMethod: subscription.paymentMethod,

      scheduled_date: subscription.nextDeliveryDate
    });

    // ===============================
    // 🔄 UPDATE NEXT DELIVERY DATE
    // ===============================
    const nextDeliveryDate = new Date(subscription.nextDeliveryDate);

    switch (subscription.frequency) {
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

    subscription.nextDeliveryDate = nextDeliveryDate;
    subscription.reminderSent = false;

    await subscription.save();

    // ===============================
    // 🏥 UPDATE PHARMACY STATS
    // ===============================
    await Pharmacy.findByIdAndUpdate(subscription.pharmacy._id, {
      $inc: { totalOrders: 1 }
    });

    res.status(201).json({
      success: true,
      data: order
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🟡 GET ALL ORDERS
// ===============================
router.get('/', auth, async (req, res) => {
  try {
    let query = {};

    // FIXED ROLE LOGIC (new schema)
    if (req.user.role === 'patient') {
      query.patient = req.user._id;
    }

    if (req.user.role === 'pharmacy') {
      query.pharmacy = req.user._id;
    }

    const { status, page = 1, limit = 10 } = req.query;

    if (status) query.status = status;

    const orders = await Order.find(query)
      .populate('patient', 'name phone')
      .populate('pharmacy', 'name phone')
      .populate('subscription', 'frequency medications')
      .limit(Number(limit))
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const count = await Order.countDocuments(query);

    res.json({
      success: true,
      count: orders.length,
      total: count,
      totalPages: Math.ceil(count / limit),
      currentPage: Number(page),
      data: orders
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🔵 GET SINGLE ORDER
// ===============================
router.get('/:id', auth, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('patient', 'name phone')
      .populate('pharmacy', 'name phone')
      .populate('subscription', 'frequency medications');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // FIX: proper ObjectId comparison
    if (
      req.user.role !== 'admin' &&
      order.patient.toString() !== req.user._id.toString() &&
      order.pharmacy.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    res.json({
      success: true,
      data: order
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===============================
// 🟣 UPDATE ORDER STATUS
// ===============================
router.put('/:id/status', auth, pharmacyOnly, async (req, res) => {
  try {
    const { status, deliveryNotes, trackingId } = req.body;

    const updateData = {
      status,
      updatedAt: Date.now()
    };

    if (deliveryNotes) updateData.deliveryNotes = deliveryNotes;
    if (trackingId) updateData.trackingId = trackingId;
    if (status === 'delivered') updateData.deliveredAt = Date.now();

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true }
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({
      success: true,
      data: order
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;