const assert = require("node:assert/strict");
const test = require("node:test");
const mongoose = require("mongoose");
const User = require("../models/User");
const Product = require("../models/Product");
const Inquiry = require("../models/Inquiry");
const isAuth = require("../middleware/isAuth");

test("dealer accounts default to pending and do not serialize password hashes", async () => {
  const dealer = new User({
    fullName: "Test Dealer",
    businessName: "Furniture Shop",
    email: "dealer@example.com",
    passwordHash: "hashed-password",
  });

  await dealer.validate();

  assert.equal(dealer.role, "dealer");
  assert.equal(dealer.dealerApproval.status, "pending");
  assert.equal(dealer.email, "dealer@example.com");
  assert.equal(Object.hasOwn(dealer.toJSON(), "passwordHash"), false);
});

test("products require a variant with both customer-tier prices", async () => {
  const product = new Product({
    name: "Dining Table",
    slug: "dining-table",
    category: new mongoose.Types.ObjectId(),
    variants: [
      {
        sku: "TABLE-6",
        name: "Six Seat",
        prices: { retail: 45000, dealer: 36000 },
      },
    ],
  });

  await product.validate();
  assert.equal(product.variants[0].prices.retail, 45000);
  assert.equal(product.variants[0].prices.dealer, 36000);

  product.variants.push({
    sku: "TABLE-6",
    name: "Duplicate SKU",
    prices: { retail: 45000, dealer: 36000 },
  });

  await assert.rejects(product.validate());
});

test("inquiries retain requester and email delivery status", async () => {
  const buyerInquiry = new Inquiry({
    product: new mongoose.Types.ObjectId(),
    productName: "Dining Table",
    productSlug: "dining-table",
    customerName: "Test Buyer",
    customerEmail: "buyer@example.com",
    customerPhone: "5551234567",
  });

  await buyerInquiry.validate();

  assert.equal(buyerInquiry.requesterType, "buyer");
  assert.equal(buyerInquiry.status, "new");
  assert.equal(buyerInquiry.emailNotification.status, "pending");
  assert.equal(buyerInquiry.emailNotification.attempts, 0);

  const dealerInquiry = new Inquiry({
    product: new mongoose.Types.ObjectId(),
    requesterType: "dealer",
    requestedBy: new mongoose.Types.ObjectId(),
    productName: "Dining Table",
    customerName: "Test Dealer",
    customerBusinessName: "Furniture Shop",
    customerEmail: "dealer@example.com",
  });

  await dealerInquiry.validate();
  assert.equal(dealerInquiry.requesterType, "dealer");
  assert.equal(dealerInquiry.customerBusinessName, "Furniture Shop");
});

test("authentication middleware rejects missing and invalid bearer tokens", async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-only-secret";

  const invoke = (authorization) =>
    new Promise((resolve, reject) => {
      const req = { headers: authorization ? { authorization } : {} };
      const res = {
        status(code) {
          this.statusCode = code;
          return this;
        },
        json(body) {
          resolve({ status: this.statusCode, body });
        },
      };

      isAuth(req, res, reject);
    });

  try {
    const missing = await invoke(undefined);
    const invalid = await invoke("Bearer invalid-token");

    assert.equal(missing.status, 401);
    assert.equal(invalid.status, 401);
  } finally {
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousSecret;
    }
  }
});
