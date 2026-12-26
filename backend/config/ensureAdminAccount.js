const bcrypt = require("bcrypt");
const User = require("../models/User");

const ensureAdminAccount = async () => {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  const configured = [ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD].filter(Boolean).length;

  if (configured === 0) {
    console.warn("Admin bootstrap skipped: set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD.");
    return;
  }

  if (configured !== 3) {
    throw new Error("Admin bootstrap requires ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD.");
  }

  if (Buffer.byteLength(ADMIN_PASSWORD, "utf8") < 8 || Buffer.byteLength(ADMIN_PASSWORD, "utf8") > 72) {
    throw new Error("ADMIN_PASSWORD must be between 8 and 72 bytes.");
  }

  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existingUser = await User.findOne({ email }).select("+passwordHash");

  if (existingUser) {
    if (existingUser.role !== "admin") {
      throw new Error("ADMIN_EMAIL is already assigned to a non-admin account.");
    }
    return;
  }

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await User.create({
    fullName: ADMIN_NAME.trim(),
    email,
    passwordHash,
    role: "admin",
  });

  console.log("Initial admin account created.");
};

module.exports = ensureAdminAccount;
