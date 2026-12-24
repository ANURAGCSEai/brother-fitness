export const openWhatsApp = (phone, message) => {
  let cleanNumber = String(phone).replace(/\D/g, '');
  if (cleanNumber.length === 10) {
    cleanNumber = `91${cleanNumber}`;
  }
  const encodedMsg = encodeURIComponent(message);
  window.open(`https://wa.me/${cleanNumber}?text=${encodedMsg}`, '_blank');
};