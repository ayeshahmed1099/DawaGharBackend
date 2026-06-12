const mongoose = require('mongoose');

// MEDICATION SUB-SCHEMA
const medicationSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },

  dosage: {
    type: String,
    required: true
  },

  frequency: {
    type: String,
    required: true
  },

  duration: {
    type: String,
    required: true
  },

  quantity: {
    type: Number,
    required: true
  },

  instructions: String,

  brand: String,

  generic: String
});

// PRESCRIPTION MAIN SCHEMA
const prescriptionSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  imageUrl: {
    type: String,
    required: true
  },

  cloudinaryId: String,

  medications: [medicationSchema],

  doctorName: String,

  hospital: String,

  prescriptionDate: Date,

  expiryDate: Date,

  status: {
    type: String,
    enum: ['pending', 'verified', 'active', 'expired', 'cancelled'],
    default: 'pending'
  },

  verifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },

  notes: String,

  createdAt: {
    type: Date,
    default: Date.now
  },

  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Prescription', prescriptionSchema);