const mongoose = require('mongoose');

const whatsappLogSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },

  phone: {
    type: String,
    required: true
  },

  messageType: {
    type: String,
    enum: ['incoming', 'outgoing'],
    required: true
  },

  content: String,

  mediaUrl: String,

  twilioSid: String,

  status: {
    type: String,
    enum: ['sent', 'delivered', 'read', 'failed'],
    default: 'sent'
  },

  prescription: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Prescription'
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('WhatsAppLog', whatsappLogSchema);