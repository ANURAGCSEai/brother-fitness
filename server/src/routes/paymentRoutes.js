const express = require('express');
const crypto = require('crypto');
const Member = require('../models/Member');
const { createRenewalLink } = require('../services/razorpayService');
const { sendWhatsAppMessage } = require('../services/whatsappService');

const router = express.Router();

const PLAN_DAYS = {
  '1_month': 30,
  '2_months': 60,
  '3_months': 90,
};

// POST /api/payments/create-link/:memberId - Generate & send 1-tap renewal link
router.post('/create-link/:memberId', async (req, res) => {
  try {
    const member = await Member.findById(req.params.memberId);
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found' });
    }

    const linkData = await createRenewalLink(member);
    const gymName = process.env.GYM_NAME || 'Brother Fitness';

    await sendWhatsAppMessage(
      member.phone,
      `Hi ${member.name}, tap the link below to renew your ${gymName} membership (₹${member.fees}):\n${linkData.short_url}`
    );

    res.status(200).json({ success: true, paymentUrl: linkData.short_url });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/payments/webhook - Razorpay auto-confirm renewal
router.post('/webhook', async (req, res) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers['x-razorpay-signature'];

    if (webhookSecret && signature) {
      const expectedSignature = crypto
        .createHmac('sha256', webhookSecret)
        .update(JSON.stringify(req.body))
        .digest('hex');

      if (expectedSignature !== signature) {
        return res.status(400).json({ message: 'Invalid webhook signature' });
      }
    }

    const event = req.body.event;
    if (event === 'payment_link.paid') {
      const notes = req.body.payload?.payment_link?.entity?.notes;
      const memberId = notes?.memberId;

      if (memberId) {
        const member = await Member.findById(memberId);
        if (member) {
          const daysToAdd = PLAN_DAYS[member.plan] || 30;
          const baseDate = new Date(member.expiryDate) > new Date()
            ? new Date(member.expiryDate)
            : new Date();
          baseDate.setDate(baseDate.getDate() + daysToAdd);

          member.expiryDate = baseDate;
          member.status = 'active';
          member.paymentStatus = 'paid';
          member.lastReminderSent = null;
          await member.save();

          await sendWhatsAppMessage(
            member.phone,
            `Payment received! ✅ Your Brother Fitness membership is renewed till ${baseDate.toLocaleDateString('en-IN')}. See you at the gym!`
          );
        }
      }
    }

    res.status(200).json({ status: 'ok' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;