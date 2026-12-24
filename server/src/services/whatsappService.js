const axios = require('axios');

const sendWhatsAppMessage = async (toPhone, messageText) => {
  const token = process.env.META_WHATSAPP_TOKEN;
  const phoneNumberId = process.env.META_PHONE_NUMBER_ID;

  // Format Indian 10-digit number to 91XXXXXXXXXX
  const formattedPhone = toPhone.startsWith('91') ? toPhone : `91${toPhone}`;

  // Fallback for local testing before adding real Meta API credentials
  if (!token || !phoneNumberId || token.startsWith('EAAG...')) {
    console.log(`[WhatsApp TEST MODE] To: ${formattedPhone} | Message:\n${messageText}\n`);
    return { success: true, mode: 'test' };
  }

  try {
    const url = `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`;
    const response = await axios.post(
      url,
      {
        messaging_product: 'whatsapp',
        to: formattedPhone,
        type: 'text',
        text: { body: messageText },
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    console.log(`[WhatsApp SENT] To: ${formattedPhone}`);
    return { success: true, data: response.data };
  } catch (error) {
    console.error(
      `[WhatsApp ERROR] To: ${formattedPhone} |`,
      error.response?.data || error.message
    );
    return { success: false, error: error.message };
  }
};

module.exports = { sendWhatsAppMessage };