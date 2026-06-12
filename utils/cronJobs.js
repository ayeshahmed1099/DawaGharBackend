const cron = require('node-cron');
const Subscription = require('../models/Subscription');
const Order = require('../models/Order');
const Pharmacy = require('../models/Pharmacy');
const { sendWhatsAppMessage } = require('../routes/whatsapp');

const initCronJobs = () => {
  // Run every day at 9:00 AM PKT
  cron.schedule('0 9 * * *', async () => {
    console.log('Running daily subscription check...');

    try {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);

      const dayAfterTomorrow = new Date(tomorrow);
      dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 1);

      // Find subscriptions with delivery tomorrow
      const upcomingSubscriptions = await Subscription.find({
        status: 'active',
        nextDeliveryDate: {
          $gte: tomorrow,
          $lt: dayAfterTomorrow
        },
        reminderSent: false
      }).populate('patient', 'name phone').populate('pharmacy', 'name');

      for (const sub of upcomingSubscriptions) {
        try {
          // Send reminder via WhatsApp
          const message = 
            `Hello ${sub.patient.name}! 👋\n\n` +
            `Your monthly medicine delivery is scheduled for tomorrow.\n\n` +
            `Medicines: ${sub.medications.map(m => m.name).join(', ')}\n` +
            `Pharmacy: ${sub.pharmacy.name}\n\n` +
            `Please ensure someone is available to receive the delivery.`;

          await sendWhatsAppMessage(sub.patient.phone, message);

          sub.reminderSent = true;
          await sub.save();

          console.log(`Reminder sent to ${sub.patient.phone}`);
        } catch (err) {
          console.error(`Failed to send reminder to ${sub.patient.phone}:`, err);
        }
      }

      // Auto-create orders for today
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const nextDay = new Date(today);
      nextDay.setDate(nextDay.getDate() + 1);

      const dueSubscriptions = await Subscription.find({
        status: 'active',
        nextDeliveryDate: {
          $gte: today,
          $lt: nextDay
        }
      }).populate('pharmacy').populate('patient');

      for (const sub of dueSubscriptions) {
        try {
          const items = sub.medications.map(med => ({
            medicationName: med.name,
            dosage: med.dosage,
            quantity: med.quantity,
            unitPrice: med.price,
            totalPrice: med.price * med.quantity
          }));

          await Order.create({
            subscription: sub._id,
            patient: sub.patient._id,
            pharmacy: sub.pharmacy._id,
            items,
            deliveryAddress: sub.deliveryAddress,
            totalAmount: sub.totalAmount,
            paymentMethod: sub.paymentMethod,
            deliveryDate: sub.nextDeliveryDate
          });

          // Update next delivery date
          const nextDeliveryDate = new Date(sub.nextDeliveryDate);
          switch (sub.frequency) {
            case 'weekly': nextDeliveryDate.setDate(nextDeliveryDate.getDate() + 7); break;
            case 'biweekly': nextDeliveryDate.setDate(nextDeliveryDate.getDate() + 14); break;
            case 'bimonthly': nextDeliveryDate.setMonth(nextDeliveryDate.getMonth() + 2); break;
            default: nextDeliveryDate.setMonth(nextDeliveryDate.getMonth() + 1);
          }

          sub.nextDeliveryDate = nextDeliveryDate;
          sub.reminderSent = false;
          await sub.save();

          await Pharmacy.findByIdAndUpdate(sub.pharmacy._id, {
            $inc: { totalOrders: 1 }
          });

          console.log(`Auto-order created for subscription ${sub._id}`);
        } catch (err) {
          console.error(`Failed to create order for subscription ${sub._id}:`, err);
        }
      }

      console.log('Daily subscription check completed');
    } catch (error) {
      console.error('Cron job error:', error);
    }
  }, {
    timezone: 'Asia/Karachi'
  });

  console.log('Cron jobs initialized');
};

module.exports = initCronJobs;
