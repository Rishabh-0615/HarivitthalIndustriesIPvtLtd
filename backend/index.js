const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");

const connectDB = require("./config/db");
const ensureAdminAccount = require("./config/ensureAdminAccount");
const errorHandler = require("./middleware/errorHandler");

// Load environment variables
dotenv.config();

const app = express();
const allowedClientOrigins = [
  "https://harivitthalindustriesipvtltd.in",
  "https://www.harivitthalindustriesipvtltd.in",
  "https://harivitthal-industries-i-pvt-ltd.vercel.app",
  "http://localhost:5173",
];

app.use(
  cors({
    origin: allowedClientOrigins,
    credentials: true,
  })
);

// Security middleware
app.use(helmet());

// Body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Cookie parser
app.use(cookieParser());

// CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      callback(null, !origin || allowedClientOrigins.includes(origin));
    },
    credentials: true,
  })
);

// API routes
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Furniture Inventory API is running!",
  });
});

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/products", require("./routes/productRoutes"));
app.use("/api/categories", require("./routes/categoryRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));
// app.use("/api/sheets", require("./routes/sheetRoutes"));
app.use(errorHandler);

// Start server
const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET must be set before starting the server.");
    }

    await connectDB();
    await ensureAdminAccount();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
