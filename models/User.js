const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },

  phone: {
    type: String,
    required: true,
    unique: true,
    match: [/^\+92[0-9]{10}$/, 'Please enter a valid Pakistani phone number']
  },

  email: {
    type: String,
    lowercase: true,
    trim: true,
    default: null
  },

  password: {
    type: String,
    required: true,
    minlength: 6,
    select: false
  },

  role: {
    type: String,
    enum: ['patient', 'admin', 'pharmacy', 'rider'],
    default: 'patient'
  },

  // ✅ FRONTEND ADDRESS STRUCTURE FIXED
  address: {
    street: {
      type: String,
      required: true
    },
    city: {
      type: String,
      required: true
    },
    province: {
      type: String,
      required: true,
      enum: ['Sindh', 'Punjab', 'Balochistan', 'KPK', 'Gilgit Baltistan', 'Islamabad']
    }
  },

  dateOfBirth: {
    type: Date,
    required: true
  },

  gender: {
    type: String,
    enum: ['male', 'female', 'other'],
    required: true
  },

  emergencyContact: {
    name: String,
    phone: String,
    relation: String
  },

  isActive: {
    type: Boolean,
    default: true
  },

  whatsappOptIn: {
    type: Boolean,
    default: true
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


// 🔐 HASH PASSWORD
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});


// 🔑 PASSWORD CHECK
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);