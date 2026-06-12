const mongoose = require('mongoose');

// ITEM SUB-SCHEMA
const orderItemSchema = new mongoose.Schema({
  medicationName: {
    type: String,
    required: true
  },

  dosage: String,

  quantity: {
    type: Number,
    required: true
  },

  unitPrice: {
    type: Number,
    required: true
  },

  totalPrice: {
    type: Number,
    required: true
  }
});

// ORDER SCHEMA
const orderSchema = new mongoose.Schema({
  subscription: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subscription'
  },

  // 👇 patient = User._id
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  pharmacy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Pharmacy',
    required: true
  },

  items: [orderItemSchema],

  status: {
    type: String,
    enum: [
      'pending',
      'confirmed',
      'preparing',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'returned'
    ],
    default: 'pending'
  },

  deliveryAddress: {
    street: String,
    city: String,
    province: String,
    postalCode: String,
    instructions: String
  },

  deliveryDate: Date,

  deliveredAt: Date,

  deliveryNotes: String,

  totalAmount: {
    type: Number,
    required: true
  },

  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'failed', 'refunded'],
    default: 'pending'
  },

  paymentMethod: {
    type: String,
    enum: ['cod', 'card', 'wallet'],
    default: 'cod'
  },

  trackingId: String,

  createdAt: {
    type: Date,
    default: Date.now
  },

  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Order', orderSchema);