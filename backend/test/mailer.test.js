const assert = require("node:assert/strict");
const test = require("node:test");
const nodemailer = require("nodemailer");

test("notification emails include themed, escaped HTML and plain-text fallbacks", async () => {
  const envKeys = [
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_USER",
    "SMTP_PASS",
    "MAIL_FROM",
    "ADMIN_EMAIL",
  ];
  const previousEnv = Object.fromEntries(
    envKeys.map((key) => [key, process.env[key]])
  );
  const originalCreateTransport = nodemailer.createTransport;
  const sentMessages = [];

  Object.assign(process.env, {
    SMTP_HOST: "smtp.example.test",
    SMTP_PORT: "587",
    SMTP_USER: "sender@example.test",
    SMTP_PASS: "test-password",
    MAIL_FROM: "sender@example.test",
    ADMIN_EMAIL: "admin@example.test",
  });
  nodemailer.createTransport = () => ({
    sendMail: async (message) => {
      sentMessages.push(message);
      return { accepted: [message.to] };
    },
  });

  try {
    const {
      sendDealerSignupNotification,
      sendPasswordResetOtp,
      sendInquiryNotification,
    } = require("../config/mailer");
    await sendInquiryNotification({
      _id: "inquiry-id",
      requesterType: "buyer",
      product: { _id: "product-id", slug: "sofa" },
      productName: '<script>alert("product")</script>',
      productSlug: "sofa",
      customerName: '<img src=x onerror="alert(1)">',
      customerEmail: "buyer@example.test",
      customerPhone: "1234567890",
      message: "<script>alert('message')</script>",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    await sendDealerSignupNotification({
      _id: "dealer-id",
      fullName: "<b>Dealer</b>",
      businessName: "Sample Furniture",
      email: "dealer@example.test",
      phone: "1234567890",
    });
    await sendPasswordResetOtp(
      { fullName: "<b>Customer</b>", email: "customer@example.test" },
      "123456",
      10
    );

    const [inquiry, signup, passwordReset] = sentMessages;
    assert.equal(inquiry.to, "admin@example.test");
    assert.equal(inquiry.replyTo, "buyer@example.test");
    assert.match(inquiry.html, /#343d32/);
    assert.match(inquiry.html, /#aa7155/);
    assert.match(inquiry.html, /&lt;script&gt;alert\(&quot;product&quot;\)&lt;\/script&gt;/);
    assert.match(inquiry.html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
    assert.match(inquiry.html, /&lt;script&gt;alert\(&#39;message&#39;\)&lt;\/script&gt;/);
    assert.doesNotMatch(inquiry.html, /<script>|<img src=x/);
    assert.match(inquiry.text, /Product: <script>alert\("product"\)<\/script>/);
    assert.match(inquiry.text, /Description:\n<script>alert\('message'\)<\/script>/);
    assert.equal(signup.to, "admin@example.test");
    assert.match(signup.html, /Dealer application received/);
    assert.match(signup.html, /&lt;b&gt;Dealer&lt;\/b&gt;/);
    assert.match(signup.text, /Name: <b>Dealer<\/b>/);
    assert.equal(passwordReset.to, "customer@example.test");
    assert.match(passwordReset.html, /Reset your password/);
    assert.match(passwordReset.html, /&lt;b&gt;Customer&lt;\/b&gt;/);
    assert.match(passwordReset.html, /123456/);
    assert.match(passwordReset.text, /Your password reset code is: 123456/);
  } finally {
    nodemailer.createTransport = originalCreateTransport;
    for (const key of envKeys) {
      if (previousEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previousEnv[key];
      }
    }
  }
});
