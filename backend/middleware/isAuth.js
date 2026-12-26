const jwt = require("jsonwebtoken");
const User = require("../models/User");

const isAuth = async (req, res, next) => {
  const authorization = req.headers.authorization;
  const token = authorization && authorization.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : null;

  if (!token) {
    return res.status(401).json({ message: "No token provided. Please login." });
  }

  if (!process.env.JWT_SECRET) {
    return next(new Error("JWT_SECRET is not configured."));
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (_error) {
    return res.status(401).json({ message: "Invalid or expired token." });
  }

  if (!decoded || typeof decoded !== "object" || !decoded.id) {
    return res.status(401).json({ message: "Invalid or expired token." });
  }

  try {
    const user = await User.findById(decoded.id).select("+tokenVersion");

    if (
      !user ||
      !user.isActive ||
      user.role !== decoded.role ||
      user.tokenVersion !== decoded.tokenVersion
    ) {
      return res.status(401).json({ message: "Invalid or expired token." });
    }

    if (user.role === "dealer" && user.dealerApproval.status !== "approved") {
      return res.status(403).json({ message: "Dealer account approval is required." });
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = isAuth;
