const mongoose = require('mongoose');

const subscriptionItemSchema = new mongoose.Schema({
  medicationId: {
    type: mongoose.Schema.Types.ObjectId
  },

  name: {
    type: String,
    required: true
  },

  dosage: String,

  quantity: {
    type: Number,
    required: true
  },

  price: {
    type: Number,
    required: true
  }
});

const subscriptionSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  prescription: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Prescription',
    required: true
  },

  medications: [subscriptionItemSchema],

  pharmacy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Pharmacy'
  },

  status: {
    type: String,
    enum: ['active', 'paused', 'cancelled', 'expired'],
    default: 'active'
  },

  frequency: {
    type: String,
    enum: ['weekly', 'biweekly', 'monthly', 'bimonthly'],
    default: 'monthly'
  },

  nextDeliveryDate: {
    type: Date,
    required: true
  },

  deliveryAddress: {
    street: String,
    city: String,
    province: String,
    postalCode: String,
    instructions: String
  },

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

  reminderSent: {
    type: Boolean,
    default: false
  },

  createdAt: {
    type: Date,
    default: Date.now
  },

  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Subscription', subscriptionSchema);