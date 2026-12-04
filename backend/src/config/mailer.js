const nodemailer = require('nodemailer');

let cachedTransporter = null;

async function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;

  if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
    cachedTransporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT) || 587,
      secure: Number(SMTP_PORT) === 465,
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    });
    return cachedTransporter;
  }

  // Fallback: try Ethereal test account; if offline or blocked, fall back to JSON stream logger
  try {
    const testAccount = await nodemailer.createTestAccount();
    cachedTransporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    console.log('[Mailer] Using Ethereal test SMTP account:', testAccount.user);
  } catch (err) {
    console.warn('[Mailer] Ethereal unavailable, using console JSON transport fallback:', err.message);
    cachedTransporter = nodemailer.createTransport({
      jsonTransport: true,
    });
  }

  return cachedTransporter;
}

/**
 * Sends an order confirmation email receipt.
 * Guaranteed never to throw/fail checkout if SMTP credentials are absent or offline.
 */
async function sendOrderConfirmationEmail({ toEmail, customerName, order, items }) {
  try {
    const transporter = await getTransporter();
    const from = process.env.SMTP_FROM || '"AutoParts Hub" <orders@autopartshub.com>';

    const itemsRows = items
      .map(
        (item) =>
          `<tr>
            <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${item.product_name} (${item.product_sku})</td>
            <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:center;">${item.quantity}</td>
            <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">₹${Number(item.unit_price).toLocaleString('en-IN')}</td>
          </tr>`
      )
      .join('');

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
        <div style="background:#111827;color:#ffffff;padding:20px 24px;">
          <h2 style="margin:0;color:#FF6A00;">AutoParts Hub</h2>
          <p style="margin:4px 0 0;font-size:13px;color:#d1d5db;">Order Confirmation & Tax Invoice Summary</p>
        </div>
        <div style="padding:24px;background:#ffffff;color:#111827;">
          <p>Hi <strong>${customerName}</strong>,</p>
          <p>Thank you for your order! Your payment via <strong>${order.payment_method}</strong> (${order.payment_ref}) has been confirmed.</p>
          <div style="background:#f9fafb;border-left:4px solid #FF6A00;padding:12px 16px;margin:16px 0;">
            <div><strong>Order ID:</strong> #${order.id}</div>
            <div><strong>Tracking Code:</strong> ${order.tracking_code}</div>
            <div><strong>Status:</strong> ${order.status}</div>
          </div>
          <table style="width:100%;border-collapse:collapse;margin-top:16px;font-size:14px;">
            <thead>
              <tr style="background:#f3f4f6;">
                <th style="padding:8px;text-align:left;">Part</th>
                <th style="padding:8px;text-align:center;">Qty</th>
                <th style="padding:8px;text-align:right;">Unit Price</th>
              </tr>
            </thead>
            <tbody>${itemsRows}</tbody>
          </table>
          <div style="margin-top:16px;text-align:right;font-size:14px;">
            <div>Subtotal: ₹${Number(order.subtotal).toLocaleString('en-IN')}</div>
            <div>GST (18%): ₹${Number(order.tax_amount).toLocaleString('en-IN')}</div>
            <div>Shipping: ₹${Number(order.shipping_cost).toLocaleString('en-IN')}</div>
            <div style="font-size:18px;font-weight:bold;color:#FF6A00;margin-top:6px;">
              Total Paid: ₹${Number(order.total_amount).toLocaleString('en-IN')}
            </div>
          </div>
        </div>
      </div>
    `;

    const info = await transporter.sendMail({
      from,
      to: toEmail,
      subject: `AutoParts Hub Order Confirmed — ${order.tracking_code}`,
      html,
    });

    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log(`[Mailer] Order #${order.id} Ethereal preview URL: ${previewUrl}`);
      return { delivered: true, mode: 'ethereal', previewUrl };
    }

    console.log(`[Mailer] Order #${order.id} receipt logged/sent to ${toEmail} (messageId: ${info.messageId || 'console'})`);
    return { delivered: true, mode: 'console-or-smtp', previewUrl: null };
  } catch (err) {
    console.warn(`[Mailer] Failed to send receipt for Order #${order.id} (non-blocking):`, err.message);
    return { delivered: false, mode: 'fallback-error', previewUrl: null };
  }
}

module.exports = { sendOrderConfirmationEmail };
