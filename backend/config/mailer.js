const nodemailer = require("nodemailer");

let transporter;

const getTransporter = () => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  const port = Number(SMTP_PORT);

  if (
    !SMTP_HOST ||
    !SMTP_PORT ||
    !SMTP_USER ||
    !SMTP_PASS ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error(
      "Email is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS."
    );
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 60000,
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    });
  }

  return transporter;
};

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });

const renderRows = (rows) =>
  rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:11px 13px;border-bottom:1px solid #e8e6dd;color:#71746c;font-size:12px;width:34%;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:11px 13px;border-bottom:1px solid #e8e6dd;color:#252a24;font-size:13px;line-height:1.5;word-break:break-word;vertical-align:top;">${escapeHtml(value)}</td>
        </tr>`
    )
    .join("");

const emailLayout = ({ preheader, title, intro, content }) => `
  <!doctype html>
  <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <meta name="color-scheme" content="light">
      <meta name="supported-color-schemes" content="light">
      <style>
        @media only screen and (max-width:600px) {
          .email-shell { width:100% !important; }
          .email-gutter { padding-left:18px !important;padding-right:18px !important; }
        }
      </style>
    </head>
    <body style="margin:0;padding:0;background-color:#f1f0e9;font-family:Arial,Helvetica,sans-serif;color:#252a24;">
      <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f1f0e9;">
        <tr>
          <td align="center" style="padding:32px 12px;">
            <table class="email-shell" role="presentation" width="620" cellspacing="0" cellpadding="0" border="0" style="width:620px;max-width:100%;background-color:#fffdf8;border:1px solid #deded5;">
              <tr>
                <td class="email-gutter" style="padding:24px 34px;background-color:#343d32;color:#f7f6f1;">
                  <div style="font-family:Georgia,'Times New Roman',serif;font-size:21px;letter-spacing:1px;">HARIVITTHAL INDUSTRIES I Pvt. Ltd.</div>
                  <div style="padding-top:5px;color:#d4c8b7;font-size:10px;letter-spacing:2px;text-transform:uppercase;">Furniture &amp; comfort</div>
                </td>
              </tr>
              <tr>
                <td class="email-gutter" style="padding:32px 34px 12px;">
                  <div style="margin-bottom:10px;color:#aa7155;font-size:10px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;">HariVitthal Industries I Pvt. Ltd.</div>
                  <h1 style="margin:0;color:#252a24;font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:normal;letter-spacing:-0.5px;line-height:1.2;">${escapeHtml(title)}</h1>
                  <p style="margin:13px 0 0;color:#71746c;font-size:14px;line-height:1.7;">${escapeHtml(intro)}</p>
                </td>
              </tr>
              <tr>
                <td class="email-gutter" style="padding:16px 34px 32px;">
                  ${content}
                </td>
              </tr>
              <tr>
                <td class="email-gutter" style="padding:17px 34px;border-top:1px solid #deded5;color:#71746c;font-size:10px;line-height:1.6;">
                  This is an automated notification from HariVitthal Industries I Pvt Ltd.
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
  </html>`;

const detailsTable = (rows) => `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e8e6dd;border-collapse:collapse;background-color:#fffdf8;">
    ${renderRows(rows)}
  </table>`;

const sendEmail = async ({ to, subject, text, html, replyTo }) => {
  const from = process.env.MAIL_FROM || process.env.SMTP_USER;

  if (!from) {
    throw new Error("Email is not configured. Set MAIL_FROM or SMTP_USER.");
  }

  return getTransporter().sendMail({ from, to, subject, text, html, replyTo });
};

const sendDealerSignupNotification = async (dealer) => {
  if (!process.env.ADMIN_EMAIL) {
    throw new Error("Email is not configured. Set ADMIN_EMAIL.");
  }

  const rows = [
    ["Name", dealer.fullName],
    ["Business", dealer.businessName || "Not provided"],
    ["Email", dealer.email],
    ["Phone", dealer.phone || "Not provided"],
    ["Request ID", dealer._id],
  ];

  return sendEmail({
    to: process.env.ADMIN_EMAIL,
    subject: "New dealer registration requires review",
    text: [
      "A new dealer has registered and is awaiting review.",
      "",
      ...rows.map(([label, value]) => `${label}: ${value}`),
    ].join("\n"),
    html: emailLayout({
      preheader: `Dealer application from ${dealer.businessName || dealer.fullName}`,
      title: "Dealer application received",
      intro: "A new dealer has registered and is awaiting your review.",
      content: detailsTable(rows),
    }),
  });
};

const sendPasswordResetOtp = async (user, otp, expiresInMinutes) =>
  sendEmail({
    to: user.email,
    subject: "Your password reset code",
    text: [
      `Hello ${user.fullName},`,
      "",
      `Your password reset code is: ${otp}`,
      `This code expires in ${expiresInMinutes} minutes and can be used once.`,
      "If you did not request a password reset, you can ignore this email.",
    ].join("\n"),
    html: emailLayout({
      preheader: `Your password reset code expires in ${expiresInMinutes} minutes.`,
      title: "Reset your password",
      intro: `Hello ${user.fullName}, use this one-time code to reset your password.`,
      content: `
        <div style="margin:8px 0 18px;padding:18px;border:1px solid #deded5;background-color:#f7f6f1;text-align:center;">
          <div style="color:#71746c;font-size:10px;letter-spacing:1.5px;text-transform:uppercase;">Your reset code</div>
          <div style="padding-top:9px;color:#343d32;font-family:Georgia,'Times New Roman',serif;font-size:34px;letter-spacing:7px;">${escapeHtml(otp)}</div>
        </div>
        <p style="margin:0;color:#71746c;font-size:12px;line-height:1.7;">This code expires in ${escapeHtml(expiresInMinutes)} minutes and can only be used once. If you did not request a password reset, you can ignore this email.</p>`,
    }),
  });

const sendInquiryNotification = async (inquiry) => {
  if (!process.env.ADMIN_EMAIL) {
    throw new Error("Email is not configured. Set ADMIN_EMAIL.");
  }

  const productId = inquiry.product?._id || inquiry.product;
  const productSlug = inquiry.productSlug || inquiry.product?.slug;
  const requesterLabel = inquiry.requesterType === "dealer" ? "Dealer" : "Buyer";
  const attributeEntries =
    inquiry.variantAttributes instanceof Map
      ? Array.from(inquiry.variantAttributes.entries())
      : Object.entries(inquiry.variantAttributes || {});
  const variantAttributes = attributeEntries
    .map(([name, value]) => `${name}: ${value}`)
    .join(", ");
  const rows = [
    ["Inquiry ID", inquiry._id],
    ["Request type", requesterLabel],
    ["Product", inquiry.productName],
    ["Product slug", productSlug || "Not available"],
    ["Product ID", productId || "Not available"],
    ["Variant", inquiry.variantName || "Not specified"],
    ["Variant SKU", inquiry.variantSku || "Not specified"],
    ["Variant attributes", variantAttributes || "Not specified"],
    ["Name", inquiry.customerName],
    ["Business", inquiry.customerBusinessName || "Not provided"],
    ["Email", inquiry.customerEmail],
    ["Mobile", inquiry.customerPhone || "Not provided"],
    ["Submitted at", inquiry.createdAt?.toISOString?.() || "Not available"],
  ];
  const message = inquiry.message || "No description provided.";

  return sendEmail({
    to: process.env.ADMIN_EMAIL,
    replyTo: inquiry.customerEmail,
    subject: `New ${requesterLabel.toLowerCase()} product inquiry`,
    text: [
      `A ${requesterLabel.toLowerCase()} requested more information about a product.`,
      "",
      ...rows.map(([label, value]) => `${label}: ${value}`),
      "",
      "Description:",
      message,
    ].join("\n"),
    html: emailLayout({
      preheader: `${requesterLabel} inquiry for ${inquiry.productName}`,
      title: "New product inquiry",
      intro: `A ${requesterLabel.toLowerCase()} requested more information about a product.`,
      content: `
        ${detailsTable(rows)}
        <div style="margin-top:18px;padding:17px 18px;border-left:3px solid #aa7155;background-color:#f7f6f1;">
          <div style="margin-bottom:7px;color:#71746c;font-size:10px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">Customer message</div>
          <div style="color:#252a24;font-size:13px;line-height:1.7;white-space:pre-wrap;word-break:break-word;">${escapeHtml(message)}</div>
        </div>
        <p style="margin:16px 0 0;color:#71746c;font-size:11px;line-height:1.6;">Reply directly to this email to contact the requester.</p>`,
    }),
  });
};

module.exports = {
  sendDealerSignupNotification,
  sendPasswordResetOtp,
  sendInquiryNotification,
};
