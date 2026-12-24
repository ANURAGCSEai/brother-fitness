const mongoose = require('mongoose');

const memberSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Member name is required'],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, '10-digit WhatsApp number is required'],
      unique: true,
      match: [/^[6-9]\d{9}$/, 'Please enter a valid 10-digit Indian mobile number'],
    },
    village: {
      type: String,
      trim: true,
      default: '',
    },
    plan: {
      type: String,
      enum: ['1_month', '2_months', '3_months'],
      required: true,
    },
    fees: {
      type: Number,
      required: true,
    },
    startDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expiryDate: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'expiring', 'expired'],
      default: 'active',
    },
    paymentStatus: {
      type: String,
      enum: ['paid', 'pending'],
      default: 'pending',
    },
    lastReminderSent: {
      type: String,
      enum: ['none', '3_days_before', 'expiry_day', '3_days_after'],
      default: 'none',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Member', memberSchema);