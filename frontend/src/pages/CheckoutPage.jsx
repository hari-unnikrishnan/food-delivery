import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banknote, CreditCard, MapPin, Plus, QrCode, ShieldCheck, Smartphone } from 'lucide-react';
import api from '../services/api';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { PageTransition } from '../components/MotionPrimitives';
import { formatCurrency } from '../utils/currency';
import { createUpiIntent } from '../utils/upi';
import { QRCodeSVG } from 'qrcode.react';

const loadRazorpayCheckout = () => new Promise((resolve, reject) => {
  if (window.Razorpay) {
    resolve();
    return;
  }
  const script = document.createElement('script');
  script.src = 'https://checkout.razorpay.com/v1/checkout.js';
  script.onload = () => resolve();
  script.onerror = () => reject(new Error('Could not load secure payment checkout.'));
  document.body.appendChild(script);
});

const PAYMENT_OPTIONS = [
  { id: 'card', label: 'Card (RuPay / Visa / MC)', sub: 'Indian Debit & Credit Cards', icon: CreditCard },
  { id: 'cod', label: 'Cash on Delivery', sub: 'Cash or UPI at doorstep', icon: Banknote },
];

export default function CheckoutPage() {
  const { cart, fetchCart } = useCart();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [directUpiOrder, setDirectUpiOrder] = useState(null);
  const [paymentConfig, setPaymentConfig] = useState({
    demo_mode: true,
    razorpay_enabled: false,
    direct_upi_enabled: false,
    direct_upi_id: '',
  });
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('upi_sandbox');
  const [upiId, setUpiId] = useState('alex@okicici');
  const [cardNetwork, setCardNetwork] = useState('RuPay');
  const [cardName, setCardName] = useState('');
  const [instructions, setInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressError, setAddressError] = useState('');

  const [showNewAddr, setShowNewAddr] = useState(false);
  const [newAddr, setNewAddr] = useState({
    label: 'Home',
    street_address: '',
    apartment: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'India',
  });

  const loadAddresses = async () => {
    try {
      const { data } = await api.get('/auth/addresses/');
      const list = data.results || data;
      setAddresses(list);
      if (list.length > 0 && !selectedAddressId) {
        const def = list.find((a) => a.is_default) || list[0];
        setSelectedAddressId(String(def.id));
      } else if (list.length === 0) {
        setShowNewAddr(true);
      }
    } catch {
      addToast('Could not load saved addresses. Check your connection and try again.', 'error');
    }
  };

  useEffect(() => {
    loadAddresses();
    api.get('/payments/checkout_config/')
      .then(({ data }) => {
        setPaymentConfig(data);
        if (data.direct_upi_enabled) setPaymentMethod('upi_direct');
        else if (data.demo_mode && !data.razorpay_enabled) setPaymentMethod('upi_sandbox');
      })
      .catch(() => addToast('Could not load payment options. Please retry checkout.', 'error'));
  }, []);

  const availablePaymentOptions = paymentConfig.demo_mode
    ? [
      { id: 'upi_sandbox', label: 'Demo payment (no charge)', sub: 'Simulate checkout; no payment details or money required', icon: Smartphone },
      { id: 'cod', label: 'Cash on Delivery', sub: 'Pay at the door (demo order)', icon: Banknote },
    ]
    : [
      ...(paymentConfig.razorpay_enabled
        ? [{ id: 'upi_qr', label: 'Secure UPI QR (Razorpay)', sub: 'Pay by UPI app or scan on desktop', icon: QrCode }]
        : []),
      ...(paymentConfig.direct_upi_enabled
        ? [{ id: 'upi_direct', label: 'UPI QR (manual confirmation)', sub: 'Pay to the QR and wait for admin verification', icon: QrCode }]
        : []),
      ...PAYMENT_OPTIONS,
    ];

  const handleAddAddress = async (e) => {
    e.preventDefault();
    setSavingAddress(true);
    setAddressError('');
    try {
      const { data } = await api.post('/auth/addresses/', { ...newAddr, is_default: true });
      addToast('Address saved!');
      setShowNewAddr(false);
      await loadAddresses();
      setSelectedAddressId(String(data.id));
    } catch (error) {
      const response = error.response?.data;
      const fieldError = response && Object.values(response)
        .flatMap((value) => Array.isArray(value) ? value : [value])
        .find((value) => typeof value === 'string');
      const message = response?.detail || fieldError || 'Could not save address. Check the fields and try again.';
      setAddressError(message);
      addToast(message, 'error');
    } finally {
      setSavingAddress(false);
    }
  };

  const placeOrder = async () => {
    if (!selectedAddressId) {
      addToast('Please select or add a delivery address.', 'error');
      if (addresses.length === 0) setShowNewAddr(true);
      return;
    }
    if (paymentMethod === 'gpay' && !upiId.includes('@')) {
      addToast('Please enter a valid UPI ID (e.g. name@okicici).', 'error');
      return;
    }
    setSubmitting(true);
    let checkoutOpened = false;
    try {
      if (paymentMethod === 'upi_qr') {
        await loadRazorpayCheckout();
        const { data: order } = await api.post('/orders/', {
          address_id: Number(selectedAddressId),
          payment_method: 'upi_qr',
          special_instructions: instructions,
        });
        const checkout = new window.Razorpay({
          key: order.razorpay.key_id,
          amount: order.razorpay.amount,
          currency: order.razorpay.currency,
          name: 'ZestCraft Foods',
          description: `Order ${order.order_number}`,
          order_id: order.razorpay.order_id,
          method: { upi: true, card: false, netbanking: false, wallet: false },
          handler: async (paymentResponse) => {
            try {
              const { data: paidOrder } = await api.post(
                `/orders/${order.id}/verify_payment/`,
                paymentResponse,
              );
              await fetchCart();
              addToast(`Payment confirmed. Order ${paidOrder.order_number} placed!`);
              navigate(`/track/${paidOrder.id}`);
            } catch (error) {
              addToast(
                error.response?.data?.detail || 'Payment verification failed. Retry verification or contact support.',
                'error',
              );
            } finally {
              setSubmitting(false);
            }
          },
          modal: {
            ondismiss: () => setSubmitting(false),
          },
          theme: { color: '#FF5A1F' },
        });
        checkout.on('payment.failed', (event) => {
          addToast(event.error?.description || 'UPI payment failed. You can try again.', 'error');
          setSubmitting(false);
        });
        checkout.open();
        checkoutOpened = true;
        return;
      }

      if (paymentMethod === 'upi_direct') {
        const { data: order } = await api.post('/orders/', {
          address_id: Number(selectedAddressId),
          payment_method: 'upi_direct',
          special_instructions: instructions,
        });
        setDirectUpiOrder(order);
        addToast(`UPI QR created for order ${order.order_number}. Scan it, then wait for admin payment verification.`);
        return;
      }

      if (paymentMethod === 'upi_sandbox') {
        const { data: order } = await api.post('/orders/', {
          address_id: Number(selectedAddressId),
          payment_method: 'upi_sandbox',
          special_instructions: instructions,
        });
        const { data: paidOrder } = await api.post(`/orders/${order.id}/simulate_payment/`);
        await fetchCart();
        addToast(`Demo payment successful (no money charged). Order ${paidOrder.order_number} is ready to track.`);
        navigate(`/track/${paidOrder.id}`);
        return;
      }

      const payment_meta =
        paymentMethod === 'gpay'
          ? { upi_id: upiId }
          : paymentMethod === 'card'
          ? { card_network: cardNetwork }
          : {};

      const { data } = await api.post('/orders/', {
        address_id: Number(selectedAddressId),
        payment_method: paymentMethod,
        payment_meta,
        special_instructions: instructions,
      });
      await fetchCart();
      addToast(`Order ${data.order_number} placed!`);
      navigate(`/track/${data.id}`);
    } catch (err) {
      const data = err.response?.data || {};
      const msg = data.detail || Object.values(data).flat()[0] || 'Checkout failed.';
      addToast(String(msg), 'error');
    } finally {
      if (!checkoutOpened) setSubmitting(false);
    }
  };

  if (!cart || !cart.items?.length) {
    return (
      <PageTransition className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold mb-2">No items to checkout</h1>
        <p className="text-sm text-neutral-500">Add dishes to your cart before checking out.</p>
      </PageTransition>
    );
  }

  const directUpiDetails = directUpiOrder?.direct_upi || {
    upi_id: paymentConfig.direct_upi_id,
    payee_name: paymentConfig.direct_upi_payee_name,
    amount: cart.summary.total_amount,
  };
  const directUpiIntent = paymentConfig.direct_upi_enabled
    ? createUpiIntent({
      upiId: directUpiDetails.upi_id,
      payeeName: directUpiDetails.payee_name,
      amount: directUpiDetails.amount,
      orderNumber: directUpiOrder?.order_number,
    })
    : '';

  return (
    <PageTransition className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-3xl font-extrabold text-[#141414] mb-8">Checkout</h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          {/* ADDRESSES */}
          <div className="p-6 rounded-3xl bg-white border border-neutral-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-lg flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#FF5A1F]" /> Delivery Address
              </h2>
              <button
                type="button"
                onClick={() => setShowNewAddr((isOpen) => addresses.length === 0 || !isOpen)}
                className="text-xs font-bold text-[#FF5A1F] flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add New
              </button>
            </div>

            {addresses.length === 0 && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Add a delivery address to your account before placing this order.
              </p>
            )}

            {showNewAddr && (
              <form onSubmit={handleAddAddress} className="p-4 rounded-2xl bg-[#FFF9F5] grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-neutral-600">
                  Address label
                  <select
                    required
                    value={newAddr.label}
                    onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm"
                  >
                    <option>Home</option>
                    <option>Work</option>
                    <option>Other</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-neutral-600">
                  Country
                  <input
                    required
                    autoComplete="country-name"
                    placeholder="Country"
                    value={newAddr.country}
                    onChange={(e) => setNewAddr({ ...newAddr, country: e.target.value })}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm"
                  />
                </label>
                <label className="sm:col-span-2 text-xs font-semibold text-neutral-600">
                  Street address
                  <input
                    required
                    autoComplete="street-address"
                    placeholder="House number and street"
                    value={newAddr.street_address}
                    onChange={(e) => setNewAddr({ ...newAddr, street_address: e.target.value })}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm"
                  />
                </label>
                <label className="sm:col-span-2 text-xs font-semibold text-neutral-600">
                  Apartment, suite, floor (optional)
                  <input
                    autoComplete="address-line2"
                    placeholder="Apartment, suite, floor"
                    value={newAddr.apartment}
                    onChange={(e) => setNewAddr({ ...newAddr, apartment: e.target.value })}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm"
                  />
                </label>
                <label className="text-xs font-semibold text-neutral-600">
                  City
                  <input
                    required
                    autoComplete="address-level2"
                    placeholder="City"
                    value={newAddr.city}
                    onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm"
                  />
                </label>
                <label className="text-xs font-semibold text-neutral-600">
                  State / region
                  <input
                    required
                    autoComplete="address-level1"
                    placeholder="State or region"
                    value={newAddr.state}
                    onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm"
                  />
                </label>
                <label className="text-xs font-semibold text-neutral-600">
                  Postal code / PIN
                  <input
                    required
                    autoComplete="postal-code"
                    placeholder="Postal code"
                    value={newAddr.postal_code}
                    onChange={(e) => setNewAddr({ ...newAddr, postal_code: e.target.value })}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm"
                  />
                </label>
                {addressError && <p role="alert" className="sm:col-span-2 text-xs text-red-600">{addressError}</p>}
                <div className="sm:col-span-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => { setShowNewAddr(false); setAddressError(''); }}
                    className="px-4 py-2.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold text-neutral-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAddress}
                    className="px-5 py-2.5 rounded-xl bg-[#141414] text-white text-xs font-bold disabled:opacity-60"
                  >
                    {savingAddress ? 'Saving address...' : 'Save Address'}
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {addresses.map((addr) => (
                <label
                  key={addr.id}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition ${
                    selectedAddressId === String(addr.id) ? 'border-[#FF5A1F] bg-[#FFF9F5]' : 'border-neutral-100'
                  }`}
                >
                  <input
                    type="radio"
                    name="address"
                    value={addr.id}
                    checked={selectedAddressId === String(addr.id)}
                    onChange={(e) => setSelectedAddressId(e.target.value)}
                    className="hidden"
                  />
                  <p className="font-bold text-sm">{addr.label}</p>
                  <p className="text-xs text-neutral-500 mt-1">
                    {[addr.street_address, addr.apartment, addr.city, addr.state, addr.postal_code, addr.country].filter(Boolean).join(', ')}
                  </p>
                </label>
              ))}
            </div>
          </div>

          {/* INDIAN PAYMENT METHODS */}
          <div className="p-6 rounded-3xl bg-white border border-neutral-100 shadow-sm space-y-4">
            <h2 className="font-extrabold text-lg flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#FF5A1F]" /> Payment Method
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {availablePaymentOptions.map((m) => {
                const Icon = m.icon;
                const active = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`p-4 rounded-2xl border-2 text-left transition flex items-start gap-3 cursor-pointer ${
                      active ? 'border-[#FF5A1F] bg-[#FFF9F5]' : 'border-neutral-100 hover:border-neutral-200'
                    }`}
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${active ? 'bg-[#FF5A1F] text-white' : 'bg-neutral-100 text-neutral-600'}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-sm text-[#141414]">{m.label}</p>
                      <p className="text-[11px] text-neutral-500 mt-0.5">{m.sub}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {paymentMethod === 'gpay' && (
              <div className="p-4 rounded-2xl bg-[#FFF9F5] border border-[#FF5A1F]/20 space-y-2">
                <label className="text-xs font-bold text-neutral-700 block">Enter demo UPI ID</label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="yourname@okicici"
                    className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm outline-none focus:border-[#FF5A1F]"
                  />
                  <div className="flex gap-1.5">
                    {['@okicici', '@oksbi', '@ybl'].map((suffix) => (
                      <button
                        key={suffix}
                        type="button"
                        onClick={() => setUpiId((prev) => `${prev.split('@')[0] || 'user'}${suffix}`)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-[11px] font-bold hover:border-[#FF5A1F] cursor-pointer"
                      >
                        {suffix}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {paymentMethod === 'upi_qr' && (
              <div className="p-5 rounded-2xl bg-[#FFF9F5] border border-[#FF5A1F]/20 space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <p className="font-extrabold text-sm text-[#141414]">Secure UPI payment by Razorpay</p>
                </div>
                <p className="text-xs text-neutral-600">A fresh QR code or UPI app option will appear in Razorpay Checkout for this order. Payment is confirmed by the server before the order is placed.</p>
                <p className="text-xs font-semibold text-[#FF5A1F]">Total: {formatCurrency(cart.summary.total_amount)}</p>
              </div>
            )}

            {paymentMethod === 'upi_direct' && (
              <div className="p-5 rounded-2xl bg-[#FFF9F5] border border-[#FF5A1F]/20 flex flex-col sm:flex-row items-center gap-5">
                <div className="rounded-2xl bg-white border border-neutral-200 p-3 flex items-center justify-center shrink-0 shadow-sm">
                  <QRCodeSVG
                    value={directUpiIntent}
                    size={208}
                    level="M"
                    includeMargin
                    title="UPI payment QR with exact cart amount"
                  />
                </div>
                <div className="space-y-2 text-center sm:text-left">
                  <p className="font-extrabold text-sm text-[#141414]">{directUpiOrder ? 'Scan to pay this order' : 'Scan to pay the exact cart total'}</p>
                  <p className="text-xs text-neutral-600">UPI ID: <span className="font-semibold">{directUpiDetails.upi_id}</span></p>
                  <p className="text-xs text-neutral-600">Amount: <span className="font-bold text-[#FF5A1F]">{formatCurrency(directUpiDetails.amount)}</span></p>
                  {directUpiOrder && <p className="text-xs text-neutral-600">Order: <span className="font-semibold">{directUpiOrder.order_number}</span></p>}
                  <a
                    href={directUpiIntent}
                    className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#FF5A1F] px-4 py-2 text-xs font-bold text-white"
                  >
                    Open GPay / UPI app
                  </a>
                  {directUpiOrder ? (
                    <>
                      <p className="text-[11px] text-amber-800">The QR pre-fills the payee, amount, and order note. Payment is not automatically verified; order tracking starts after an admin confirms receipt.</p>
                      <button
                        type="button"
                        onClick={() => navigate(`/track/${directUpiOrder.id}`)}
                        className="text-xs font-bold text-[#141414] underline"
                      >
                        View order and payment status
                      </button>
                    </>
                  ) : (
                    <p className="text-[11px] text-amber-800">This QR is available now and pre-fills the exact amount. Create the pending order below to add its order reference; payment still requires admin verification.</p>
                  )}
                </div>
              </div>
            )}

            {paymentMethod === 'upi_sandbox' && (
              <div className="p-5 rounded-2xl bg-sky-50 border border-sky-200 space-y-1">
                <p className="font-extrabold text-sm text-sky-900">Demo payment — no money will be charged</p>
                <p className="text-xs text-sky-800">Continue to simulate payment and open demo order tracking. No payment details are collected.</p>
                <p className="text-xs font-semibold text-sky-900">Total: {formatCurrency(cart.summary.total_amount)}</p>
              </div>
            )}

            {paymentMethod === 'card' && (
              <div className="p-4 rounded-2xl bg-[#FFF9F5] border border-[#FF5A1F]/20 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-neutral-700">Select Indian Card Network (Sandbox)</label>
                  <div className="flex gap-1.5">
                    {['RuPay', 'Visa', 'Mastercard'].map((net) => (
                      <button
                        key={net}
                        type="button"
                        onClick={() => setCardNetwork(net)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                          cardNetwork === net ? 'bg-[#141414] text-white border-[#141414]' : 'bg-white text-neutral-700 border-neutral-200'
                        }`}
                      >
                        {net}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  value={cardName}
                  onChange={(e) => setCardName(e.target.value)}
                  placeholder="Cardholder Name (Sandbox Tokenized)"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm outline-none"
                />
                <p className="text-[11px] text-neutral-500">
                  Selected: <span className="font-bold">{cardNetwork}</span> • Tokenized sandbox checkout (card digits & CVV are never collected or stored).
                </p>
              </div>
            )}

            <p className="text-xs text-emerald-700 bg-emerald-50 px-3 py-2 rounded-xl flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              {paymentConfig.demo_mode
                ? 'Demo checkout only: no real payment is processed and no payment details are collected.'
                : 'No card numbers or CVV are ever stored. Payments use sandbox gateway tokens.'}
            </p>
          </div>

          {/* INSTRUCTIONS */}
          <div className="p-6 rounded-3xl bg-white border border-neutral-100 shadow-sm">
            <label className="font-bold text-sm block mb-2">Delivery Instructions</label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Ring doorbell, leave at security gate, call on arrival..."
              className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm outline-none"
            />
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="p-6 rounded-3xl bg-[#141414] text-white space-y-4 sticky top-24">
            <h2 className="font-extrabold text-lg">Order from {cart.restaurant_name}</h2>
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {cart.items.map((ci) => (
                <div key={ci.id} className="flex justify-between text-sm text-neutral-300">
                  <span>{ci.quantity}× {ci.food_item_detail?.name}</span>
                  <span className="font-semibold text-white">{formatCurrency(ci.line_total)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-neutral-800 pt-4 space-y-2 text-sm text-neutral-300">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(cart.summary.subtotal)}</span></div>
              {Number(cart.summary.discount_amount) > 0 && (
                <div className="flex justify-between text-emerald-400"><span>Discount</span><span>-{formatCurrency(cart.summary.discount_amount)}</span></div>
              )}
              <div className="flex justify-between"><span>Taxes (8%)</span><span>{formatCurrency(cart.summary.tax_amount)}</span></div>
              <div className="flex justify-between"><span>Delivery</span><span>{formatCurrency(cart.summary.delivery_fee)}</span></div>
              <div className="flex justify-between text-xl font-extrabold text-white pt-2 border-t border-neutral-800">
                <span>Total</span><span>{formatCurrency(cart.summary.total_amount)}</span>
              </div>
            </div>
            <button
              disabled={submitting || Boolean(directUpiOrder && paymentMethod === 'upi_direct')}
              onClick={placeOrder}
              className="w-full py-4 rounded-2xl bg-[#FF5A1F] hover:bg-[#E04810] disabled:opacity-60 text-white font-bold text-sm transition cursor-pointer"
            >
              {directUpiOrder && paymentMethod === 'upi_direct'
                ? 'Order created — scan QR or open payment app'
                : submitting
                ? paymentMethod === 'upi_sandbox' ? 'Simulating demo payment...' : 'Connecting to secure checkout...'
                : paymentMethod === 'upi_qr'
                ? `Continue to UPI Payment • ${formatCurrency(cart.summary.total_amount)}`
                : paymentMethod === 'upi_direct'
                ? `Create Order & Generate UPI QR • ${formatCurrency(cart.summary.total_amount)}`
                : paymentMethod === 'upi_sandbox'
                ? 'Simulate Payment & Track Order'
                : `Place Order • ${formatCurrency(cart.summary.total_amount)}`}
            </button>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
