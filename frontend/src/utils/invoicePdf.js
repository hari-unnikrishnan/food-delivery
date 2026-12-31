import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

function haversineKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const toRad = (d) => (Number(d) * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return (R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2);
}

function formatAddress(snap) {
  if (!snap) return 'N/A';
  return [snap.label && `[${snap.label}]`, snap.street_address, snap.apartment, snap.city, snap.postal_code]
    .filter(Boolean)
    .join(', ');
}

function renderOrderPage(doc, order) {
  // Header Bar
  doc.setFillColor(20, 20, 20);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 90, 31);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('ZestCraft', 14, 15);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('FULL ORDER INVOICE & DELIVERY ROUTE REPORT', 14, 23);
  doc.text(`Order: ${order.order_number}`, 196, 15, { align: 'right' });
  doc.text(`Status: ${String(order.status || '').toUpperCase()}`, 196, 23, { align: 'right' });

  doc.setTextColor(20, 20, 20);
  let y = 40;

  // Customer & Delivery Address Box
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Customer & Delivery Address', 14, y);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  y += 6;
  doc.text(`Name: ${order.customer_name || 'N/A'}   |   Phone: ${order.customer_phone || 'N/A'}   |   Email: ${order.customer_email || 'N/A'}`, 14, y);
  y += 5;
  const addrLines = doc.splitTextToSize(`Delivery Address: ${formatAddress(order.delivery_address_snapshot)}`, 182);
  doc.text(addrLines, 14, y);
  y += addrLines.length * 5 + 4;

  // Restaurant & Delivery Partner + Route Details
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Delivery Partner & Route Details', 14, y);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  y += 6;
  doc.text(`Restaurant: ${order.restaurant_name || 'N/A'} (${order.restaurant_address || 'N/A'})`, 14, y);
  y += 5;
  doc.text(
    `Rider: ${order.driver_name || 'Unassigned'}   |   Phone: ${order.driver_phone || 'N/A'}   |   Gender: ${order.driver_gender || 'N/A'}`,
    14,
    y
  );
  y += 5;
  doc.text(
    `Vehicle: ${order.driver_vehicle || 'N/A'} (${order.driver_vehicle_number || 'N/A'})   |   Rating: ${order.driver_rating || 'N/A'}`,
    14,
    y
  );
  y += 5;

  const snap = order.delivery_address_snapshot || {};
  const distKm = haversineKm(order.restaurant_lat, order.restaurant_lng, snap.latitude, snap.longitude);
  doc.text(
    `Route Progress: ${order.route_progress ?? 0}% (${order.tracking_mode || 'simulated'})   |   Distance: ${distKm ? `${distKm} km` : 'N/A'}   |   GPS: ${order.driver_lat || '—'}, ${order.driver_lng || '—'}`,
    14,
    y
  );
  y += 8;

  // Itemized Table
  const rows = (order.items || []).map((it) => [
    it.food_name,
    String(it.quantity),
    `$${it.unit_price}`,
    `$${it.total_price}`,
  ]);

  autoTable(doc, {
    startY: y,
    head: [['Dish / Item', 'Qty', 'Unit Price', 'Line Total']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [255, 90, 31], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 9.5 },
  });

  const finalY = doc.lastAutoTable.finalY + 8;
  doc.setFontSize(9.5);
  doc.text(`Payment: ${order.payment_method || 'N/A'} (${order.payment_status || 'N/A'})   |   TXN: ${order.transaction_id || 'N/A'}`, 14, finalY);
  doc.text(`Subtotal: $${order.subtotal}`, 196, finalY, { align: 'right' });
  doc.text(`Discount: -$${order.discount_amount}`, 196, finalY + 5, { align: 'right' });
  doc.text(`Tax (8%): $${order.tax_amount}`, 196, finalY + 10, { align: 'right' });
  doc.text(`Delivery Fee: $${order.delivery_fee}`, 196, finalY + 15, { align: 'right' });
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`Grand Total: $${order.total_amount}`, 196, finalY + 23, { align: 'right' });
}

export function downloadOrderInvoicePdf(order) {
  const doc = new jsPDF();
  renderOrderPage(doc, order);
  doc.save(`ZestCraft_Invoice_${order.order_number}.pdf`);
}

export function downloadAllOrdersPdf(orders) {
  if (!orders || orders.length === 0) return;
  const doc = new jsPDF();
  orders.forEach((order, idx) => {
    if (idx > 0) doc.addPage();
    renderOrderPage(doc, order);
  });
  doc.save(`ZestCraft_All_Invoices_${new Date().toISOString().slice(0, 10)}.pdf`);
}
