const Razorpay = require('razorpay');

const createRenewalLink = async (member) => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  // Fallback for local testing before adding real Razorpay keys
  if (!keyId || !keySecret || keyId.includes('xxxx')) {
    const mockLink = `${process.env.CLIENT_URL || 'http://localhost:5173'}/join?renew=${member._id}`;
    console.log(`[Razorpay TEST MODE] Generated link for ${member.name}: ${mockLink}`);
    return { short_url: mockLink, mode: 'test' };
  }

  const razorpay = new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });

  const paymentLink = await razorpay.paymentLink.create({
    amount: member.fees * 100, // Amount in paise (e.g. 500 -> 50000)
    currency: 'INR',
    description: `Brother Fitness Renewal - ${member.plan.replace('_', ' ').toUpperCase()}`,
    customer: {
      name: member.name,
      contact: `+91${member.phone}`,
    },
    notify: { sms: false, email: false },
    notes: {
      memberId: member._id.toString(),
      plan: member.plan,
    },
  });

  return { short_url: paymentLink.short_url, id: paymentLink.id };
};

module.exports = { createRenewalLink };