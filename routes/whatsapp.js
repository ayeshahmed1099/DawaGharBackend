// const express = require('express');
// const twilio = require('twilio');
// const User = require('../models/User');
// const Prescription = require('../models/Prescription');
// const WhatsAppLog = require('../models/WhatsAppLog');
// const cloudinary = require('../utils/cloudinary');
// const router = express.Router();

// const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

// // Helper: Send WhatsApp message
// const sendWhatsAppMessage = async (to, body, mediaUrl = null) => {
//   try {
//     const messageOptions = {
//       from: `whatsapp:${process.env.TWILIO_PHONE_NUMBER}`,
//       to: `whatsapp:${to}`,
//       body
//     };
//     if (mediaUrl) messageOptions.mediaUrl = [mediaUrl];

//     const message = await client.messages.create(messageOptions);

//     await WhatsAppLog.create({
//       phone: to,
//       messageType: 'outgoing',
//       content: body,
//       mediaUrl,
//       twilioSid: message.sid,
//       status: 'sent'
//     });

//     return message;
//   } catch (error) {
//     console.error('WhatsApp send error:', error);
//     throw error;
//   }
// };

// // @route   POST /api/whatsapp/webhook
// // @desc    Receive incoming WhatsApp messages
// // @access  Public (Twilio webhook)
// router.post('/webhook', async (req, res) => {
//   try {
//     const { From, Body, NumMedia, MediaUrl0, ProfileName } = req.body;
//     const phone = From.replace('whatsapp:', '');

//     console.log(`Incoming WhatsApp from ${phone}: ${Body}`);

//     // Log incoming message
//     await WhatsAppLog.create({
//       phone,
//       messageType: 'incoming',
//       content: Body,
//       mediaUrl: MediaUrl0 || null
//     });

//     // Find or create user
//     let user = await User.findOne({ phone });

//     if (!user) {
//       // Send welcome message for new users
//       await sendWhatsAppMessage(phone, 
//         `Welcome to Dawa Ghar! 👋\n\n` +
//         `Your chronic care medicine subscription service.\n\n` +
//         `To get started, please register on our website: ${process.env.FRONTEND_URL}/register\n\n` +
//         `Or reply with your name to create a quick profile.`
//       );
//       return res.status(200).send('OK');
//     }

//     // Handle prescription image
//     if (NumMedia > 0 && MediaUrl0) {
//       // Download and upload to Cloudinary
//       const uploadResult = await cloudinary.uploadFromUrl(MediaUrl0);

//       const prescription = await Prescription.create({
//         patient: user._id,
//         imageUrl: uploadResult.secure_url,
//         cloudinaryId: uploadResult.public_id,
//         status: 'pending'
//       });

//       await sendWhatsAppMessage(phone,
//         `Thank you! Your prescription has been received. 📋\n\n` +
//         `Prescription ID: ${prescription._id}\n` +
//         `Our team will verify it within 24 hours.\n\n` +
//         `You will receive a confirmation once it's ready for subscription.`
//       );

//       return res.status(200).send('OK');
//     }

//     // Handle text commands
//     const command = Body.toLowerCase().trim();

//     if (command.includes('status') || command.includes('order')) {
//       const subscriptions = await require('../models/Subscription').find({ 
//         patient: user._id, 
//         status: 'active' 
//       }).populate('pharmacy', 'name');

//       if (subscriptions.length === 0) {
//         await sendWhatsAppMessage(phone, 
//           `You don't have any active subscriptions.\n` +
//           `Send a picture of your prescription to start!`
//         );
//       } else {
//         let msg = `Your Active Subscriptions:\n\n`;
//         subscriptions.forEach((sub, idx) => {
//           msg += `${idx + 1}. ${sub.medications.map(m => m.name).join(', ')}\n`;
//           msg += `   Pharmacy: ${sub.pharmacy.name}\n`;
//           msg += `   Next Delivery: ${sub.nextDeliveryDate.toDateString()}\n\n`;
//         });
//         await sendWhatsAppMessage(phone, msg);
//       }
//     } else if (command.includes('help')) {
//       await sendWhatsAppMessage(phone,
//         `Dawa Ghar Commands:\n\n` +
//         `📸 Send prescription photo - Start new subscription\n` +
//         `📋 "Status" - Check active subscriptions\n` +
//         `📞 "Help" - Show this menu\n` +
//         `🌐 Visit: ${process.env.FRONTEND_URL}`
//       );
//     } else {
//       await sendWhatsAppMessage(phone,
//         `Hello ${user.name}! 👋\n\n` +
//         `How can I help you today?\n\n` +
//         `📸 Send a prescription photo\n` +
//         `📋 Type "Status" for subscriptions\n` +
//         `❓ Type "Help" for options`
//       );
//     }

//     res.status(200).send('OK');
//   } catch (error) {
//     console.error('Webhook error:', error);
//     res.status(200).send('OK'); // Always return 200 to Twilio
//   }
// });

// // @route   POST /api/whatsapp/send-reminder
// // @desc    Send delivery reminder (admin/system)
// // @access  Private
// router.post('/send-reminder', async (req, res) => {
//   try {
//     const { subscriptionId } = req.body;

//     const subscription = await require('../models/Subscription').findById(subscriptionId)
//       .populate('patient', 'name phone')
//       .populate('pharmacy', 'name');

//     if (!subscription) {
//       return res.status(404).json({ success: false, message: 'Subscription not found' });
//     }

//     const message = 
//       `Hello ${subscription.patient.name}! 👋\n\n` +
//       `Your monthly medicine delivery is scheduled for tomorrow.\n\n` +
//       `Medicines: ${subscription.medications.map(m => m.name).join(', ')}\n` +
//       `Pharmacy: ${subscription.pharmacy.name}\n\n` +
//       `Please ensure someone is available to receive the delivery.\n` +
//       `Reply "CONFIRM" to confirm or "RESCHEDULE" to change.`;

//     await sendWhatsAppMessage(subscription.patient.phone, message);

//     subscription.reminderSent = true;
//     await subscription.save();

//     res.json({ success: true, message: 'Reminder sent' });
//   } catch (error) {
//     res.status(500).json({ success: false, message: error.message });
//   }
// });

// // @route   GET /api/whatsapp/logs
// // @desc    Get WhatsApp message logs
// // @access  Admin
// router.get('/logs', async (req, res) => {
//   try {
//     const { phone, page = 1, limit = 50 } = req.query;
//     const query = phone ? { phone } : {};

//     const logs = await WhatsAppLog.find(query)
//       .limit(limit * 1)
//       .skip((page - 1) * limit)
//       .sort({ createdAt: -1 });

//     res.json({ success: true, count: logs.length, data: logs });
//   } catch (error) {
//     res.status(500).json({ success: false, message: error.message });
//   }
// });

// module.exports = router;
const express = require('express');
const router = express.Router();

const twilio = require('twilio');
const User = require('../models/User');
const Prescription = require('../models/Prescription');
const WhatsAppLog = require('../models/WhatsAppLog');
const cloudinary = require('../utils/cloudinary');


// ========================
// SAFE ENV SETUP
// ========================
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioNumber = process.env.TWILIO_PHONE_NUMBER;

if (!accountSid || !authToken || !twilioNumber) {
  console.error("❌ TWILIO ENV missing. WhatsApp disabled.");
}

const client = accountSid && authToken ? twilio(accountSid, authToken) : null;


// ========================
// SAFE WHATSAPP SENDER
// ========================
const sendWhatsAppMessage = async (to, body, mediaUrl = null) => {
  try {

    // prevent crash
    if (!client) {
      console.log("⚠️ Twilio disabled (prototype mode)");
      return;
    }
    const messageOptions = {
      from: `whatsapp:${twilioNumber}`,
      to: `whatsapp:${to}`,
      body
    };

    if (mediaUrl) {
      messageOptions.mediaUrl = [mediaUrl];
    }

    const message = await client.messages.create(messageOptions);

    await WhatsAppLog.create({
      phone: to,
      messageType: 'outgoing',
      content: body,
      mediaUrl,
      twilioSid: message.sid,
      status: 'sent'
    });

    return message;

  } catch (error) {
    console.error('WhatsApp send error:', error.message);
  }
};


// ========================
// WEBHOOK
// ========================
router.post('/webhook', async (req, res) => {
  try {

    const { From, Body, NumMedia, MediaUrl0 } = req.body;

    if (!From) return res.status(200).send('OK');

    const phone = From.replace('whatsapp:', '');

    await WhatsAppLog.create({
      phone,
      messageType: 'incoming',
      content: Body || '',
      mediaUrl: MediaUrl0 || null
    });

    let user = await User.findOne({ phone });

    // NEW USER
    if (!user) {
      await sendWhatsAppMessage(
        phone,
        `Welcome to Dawa Ghar 👋\nRegister here:\n${process.env.FRONTEND_URL}/register`
      );
      return res.status(200).send('OK');
    }

    // PRESCRIPTION IMAGE
    if (NumMedia > 0 && MediaUrl0) {

      const uploadResult = await cloudinary.uploadFromUrl(MediaUrl0);

      const prescription = await Prescription.create({
        patient: user._id,
        imageUrl: uploadResult?.secure_url,
        cloudinaryId: uploadResult?.public_id,
        status: 'pending'
      });

      await sendWhatsAppMessage(
        phone,
        `Prescription received 📋\nID: ${prescription._id}`
      );

      return res.status(200).send('OK');
    }

    // COMMANDS
    const command = (Body || "").toLowerCase().trim();

    if (command.includes('status') || command.includes('order')) {

      const Subscription = require('../models/Subscription');

      const subscriptions = await Subscription.find({
        patient: user._id,
        status: 'active'
      }).populate('pharmacy', 'name');

      if (!subscriptions.length) {
        await sendWhatsAppMessage(
          phone,
          `No active subscriptions.\nSend prescription image to start.`
        );
      } else {

        let msg = `Your Subscriptions:\n\n`;

        subscriptions.forEach((sub, i) => {
          msg += `${i + 1}. ${(sub.medications || []).map(m => m?.name || 'N/A').join(', ')}\n`;
          msg += `Pharmacy: ${sub.pharmacy?.name || 'N/A'}\n\n`;
        });

        await sendWhatsAppMessage(phone, msg);
      }

    } else if (command.includes('help')) {

      await sendWhatsAppMessage(
        phone,
        `Commands:\n📸 Send prescription\n📋 Status\n❓ Help`
      );

    } else {

      await sendWhatsAppMessage(
        phone,
        `Hello ${user.name} 👋\nSend prescription image to start.`
      );
    }

    res.status(200).send('OK');

  } catch (error) {
    console.error('Webhook error:', error.message);
    res.status(200).send('OK');
  }
});


// ========================
// REMINDER
// ========================
router.post('/send-reminder', async (req, res) => {
  try {

    const Subscription = require('../models/Subscription');

    const sub = await Subscription.findById(req.body.subscriptionId)
      .populate('patient', 'name phone')
      .populate('pharmacy', 'name');

    if (!sub) {
      return res.status(404).json({ message: 'Not found' });
    }

    const msg =
      `Hello ${sub.patient.name}\n` +
      `Delivery tomorrow\n` +
      `Medicines: ${(sub.medications || []).map(m => m.name).join(', ')}`;

    await sendWhatsAppMessage(sub.patient.phone, msg);

    sub.reminderSent = true;
    await sub.save();

    res.json({ success: true });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


// ========================
// LOGS
// ========================
router.get('/logs', async (req, res) => {
  try {

    const logs = await WhatsAppLog.find(req.query.phone ? { phone: req.query.phone } : {})
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ success: true, data: logs });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;