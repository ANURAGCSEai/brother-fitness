const Member = require('../models/Member');
const { sendWhatsAppMessage } = require('../services/whatsappService');

const PLAN_CONFIG = {
  '1_month': { days: 30, fees: 500 },
  '2_months': { days: 60, fees: 900 },
  '3_months': { days: 90, fees: 1300 },
};

// POST /api/members - Register a new member
exports.registerMember = async (req, res) => {
  try {
    const { name, phone, village, plan, startDate, paymentStatus } = req.body;

    if (!name || !phone || !plan) {
      return res.status(400).json({ message: 'Name, phone, and plan are required.' });
    }

    const planKey = String(plan).trim().toLowerCase();
    const planInfo = PLAN_CONFIG[planKey];

    if (!planInfo) {
      return res.status(400).json({
        message: 'Invalid plan. Choose 1_month, 2_months, or 3_months.',
      });
    }

    const start = startDate ? new Date(startDate) : new Date();
    const expiry = new Date(start);
    expiry.setDate(expiry.getDate() + planInfo.days);

    const existing = await Member.findOne({ phone });
    if (existing) {
      return res.status(409).json({
        message: 'A member with this WhatsApp number already exists.',
      });
    }

    const member = await Member.create({
      name: name.trim(),
      phone: phone.trim(),
      village: village ? village.trim() : '',
      plan: planKey,
      fees: planInfo.fees,
      startDate: start,
      expiryDate: expiry,
      status: 'active',
      paymentStatus: paymentStatus === 'paid' ? 'paid' : 'pending',
    });

    // Send instant WhatsApp Welcome Message (non-blocking)
    const gymName = process.env.GYM_NAME || 'Brother Fitness';
    const expiryStr = expiry.toLocaleDateString('en-IN');
    const welcomeMsg =
      `Welcome to ${gymName}, ${member.name}! 💪\n\n` +
      `Your ${planKey.replace('_', ' ').toUpperCase()} membership (₹${member.fees}) is now registered.\n` +
      `Valid till: ${expiryStr}\n\n` +
      `See you at the gym! Stay consistent.`;

    sendWhatsAppMessage(member.phone, welcomeMsg);

    res.status(201).json({
      success: true,
      message: `Welcome to ${gymName}!`,
      data: member,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/members - List all members (newest first)
exports.getAllMembers = async (req, res) => {
  try {
    const members = await Member.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: members.length, data: members });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/members/:id - Update member (Mark Paid / Renew / Edit)
exports.updateMember = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const updated = await Member.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Member not found.' });
    }

    res.status(200).json({
      success: true,
      message: 'Member updated successfully.',
      data: updated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/members/:id - Delete a member
exports.deleteMember = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Member.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Member not found.' });
    }

    res.status(200).json({
      success: true,
      message: 'Member deleted successfully.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};