export const createUpiIntent = ({ upiId, payeeName, amount, orderNumber }) => {
  const params = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    am: Number(amount).toFixed(2),
    cu: 'INR',
    tn: orderNumber ? `ZestCraft order ${orderNumber}` : 'ZestCraft food order',
  });
  return `upi://pay?${params.toString()}`;
};
