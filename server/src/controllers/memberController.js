const Member = require('../models/Member');

const PLAN_CONFIG = {
  '1_month': { days: 30, fees: 500 },
  '2_months': { days: 60, fees: 900 },
  '3_months': { days: 90, fees: 1300 },
};

const PHONE_REGEX = /^[6-9]\d{9}$/;

const registerMember = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const rawPhone = req.body.phone ? String(req.body.phone).trim() : '';
    const village = String(req.body.village || '').trim();
    const plan = req.body.plan || '1_month';
    const paymentStatus = req.body.paymentStatus === 'pending' ? 'pending' : 'paid';

    if (!name || !plan) {
      return res.status(400).json({ success: false, message: 'Name and plan are required.' });
    }

    if (rawPhone && !PHONE_REGEX.test(rawPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Valid 10-digit WhatsApp number daalein ya khaali chhod dein.',
      });
    }

    const phone = rawPhone || null;

    if (phone) {
      const existingMember = await Member.findOne({ phone });
      if (existingMember) {
        return res.status(409).json({
          success: false,
          message: `Yeh WhatsApp number pehle se ${existingMember.name} ke naam par registered hai.`,
        });
      }
    }

    const planInfo = PLAN_CONFIG[plan] || PLAN_CONFIG['1_month'];
    const startDate = req.body.startDate ? new Date(req.body.startDate) : new Date();
    const expiryDate = new Date(startDate.getTime() + planInfo.days * 86400000);

    const member = await Member.create({
      name,
      phone,
      village,
      plan,
      fees: Number(req.body.fees) || planInfo.fees,
      startDate,
      expiryDate,
      status: 'active',
      paymentStatus,
    });

    return res.status(201).json({ success: true, data: member });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Yeh WhatsApp number pehle se registered hai.',
      });
    }
    return res.status(400).json({ success: false, message: err.message });
  }
};

const getAllMembers = async (req, res) => {
  try {
    const members = await Member.find().sort({ createdAt: -1 });
    return res.json({ success: true, data: members });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const updateMember = async (req, res) => {
  try {
    const updates = { ...req.body };

    if (Object.prototype.hasOwnProperty.call(updates, 'phone')) {
      const rawPhone = updates.phone ? String(updates.phone).trim() : '';
      if (rawPhone && !PHONE_REGEX.test(rawPhone)) {
        return res.status(400).json({
          success: false,
          message: 'Valid 10-digit WhatsApp number daalein ya khaali chhod dein.',
        });
      }

      const normalizedPhone = rawPhone || null;
      if (normalizedPhone) {
        const duplicateMember = await Member.findOne({
          phone: normalizedPhone,
          _id: { $ne: req.params.id },
        });
        if (duplicateMember) {
          return res.status(409).json({
            success: false,
            message: `Yeh WhatsApp number pehle se ${duplicateMember.name} ke naam par registered hai.`,
          });
        }
      }
      updates.phone = normalizedPhone;
    }

    const member = await Member.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found.' });
    }
    return res.json({ success: true, data: member });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Yeh WhatsApp number pehle se registered hai.',
      });
    }
    return res.status(400).json({ success: false, message: err.message });
  }
};

const deleteMember = async (req, res) => {
  try {
    const member = await Member.findByIdAndDelete(req.params.id);
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found.' });
    }
    return res.json({ success: true, message: 'Member deleted.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  registerMember,
  getAllMembers,
  updateMember,
  deleteMember,
};