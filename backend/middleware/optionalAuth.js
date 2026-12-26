const isAuth = require("./isAuth");

const optionalAuth = (req, res, next) => {
  if (!req.headers.authorization) {
    return next();
  }

  return isAuth(req, res, next);
};

module.exports = optionalAuth;
