const express = require('express');
const router = express.Router();
const Member = require('../models/Member');
const {
  registerMember,
  getAllMembers,
  updateMember,
  deleteMember,
} = require('../controllers/memberController');

// Existing routes
router.post('/', registerMember);
router.get('/', getAllMembers);

// Update (Mark Paid / Renew) & Delete routes
router.put('/:id', updateMember);
router.delete('/:id', deleteMember);

// POST /api/members/admin/verify - Verify Owner PIN
router.post('/admin/verify', (req, res) => {
  const { pin } = req.body;
  const adminPin = process.env.ADMIN_PIN || '1234';

  if (pin === adminPin) {
    return res.status(200).json({ success: true, message: 'PIN verified' });
  }
  return res.status(401).json({ success: false, message: 'Invalid PIN' });
});

// GET /api/members/admin/stats - Live Summary Report
router.get('/admin/stats', async (req, res) => {
  try {
    const members = await Member.find();
    const totalMembers = members.length;
    const activeMembers = members.filter((m) => m.status === 'active').length;
    const expiringOrExpired = members.filter(
      (m) => m.status === 'expiring' || m.status === 'expired'
    ).length;
    const totalRevenue = members.reduce((sum, m) => sum + (m.fees || 0), 0);

    res.status(200).json({
      success: true,
      data: { totalMembers, activeMembers, expiringOrExpired, totalRevenue },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;