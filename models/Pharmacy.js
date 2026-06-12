const mongoose = require('mongoose');

const pharmacySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },

  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },

  licenseNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },

  phone: {
    type: String,
    required: true
  },

  email: {
    type: String,
    lowercase: true,
    trim: true
  },

  address: {
    street: String,
    city: String,
    province: String,
    postalCode: String,
    coordinates: {
      lat: Number,
      lng: Number
    }
  },

  deliveryRadius: {
    type: Number,
    default: 5
  },

  isVerified: {
    type: Boolean,
    default: false
  },

  isActive: {
    type: Boolean,
    default: true
  },

  commissionRate: {
    type: Number,
    default: 10
  },

  rating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },

  totalOrders: {
    type: Number,
    default: 0
  },

  inventory: [
    {
      medicationName: {
        type: String,
        required: true
      },

      genericName: String,

      stock: {
        type: Number,
        default: 0
      },

      price: {
        type: Number,
        required: true
      },

      isAvailable: {
        type: Boolean,
        default: true
      }
    }
  ],

  createdAt: {
    type: Date,
    default: Date.now
  },

  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Pharmacy', pharmacySchema);