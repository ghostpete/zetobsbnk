import path from "path";
import url from "url";
import express from "express";
import session from "express-session";
import mongoose from "mongoose";
import bcrypt from "bcrypt";

import multer from "multer";

import User from "./schemas/User.js";

import { v2 as cloudinary } from "cloudinary";
import fs from "fs";

const HOST = process.env.HOST || "localhost";
const PORT = process.env.PORT || 4000;
const PROTOCOL = "http";

const __filename = url.fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

const MONGODB_URI = process.env.MONGODB_URI;

const upload = multer({ dest: "upload/" });

const connectDB = async () => {
  mongoose
    .connect(MONGODB_URI)
    .then(() => console.log("Connected to DB"))
    .catch((err) => console.error("MongoDB Connection Failed: ", err));

  console.log("Connecting to MongoDB...");
};

await connectDB();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploadFileOnCloudinary = async (filePath) => {
  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder: "uploads",
    });
    // Delete the file after upload
    fs.unlinkSync(filePath);

    // console.log(result);

    return result.secure_url;
  } catch (err) {
    console.log(err);
    return "";
  }
};

// --- EJS setup ---
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// --- Static files ---
app.use(express.static(path.join(__dirname, "public")));

// --- Body parsers ---
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// --- Session middleware ---
app.use(
  session({
    secret: "super-secret-key", // change this to something stronger in production
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false }, // set secure:true if using https
  })
);

// --- Dummy credentials ---
const DUMMY_BANK_ID = process.env.DUMMY_BANK_ID;
const DUMMY_PASSWORD = process.env.DUMMY_PASSWORD;

// --- Routes ---
app.get("/", (req, res) => {
  res.render("index");
});

app.get("/login", (req, res) => {
  if (req.session.userId) {
    return res.redirect("/dashboard");
  }
  res.render("login");
});

// ✅ Protect dashboard
app.get("/dashboard", (req, res) => {
  if (!req.session.userId) {
    return res.redirect("/login");
  }
  res.render("dashboard", { userId: req.session.userId });
});

// ✅ Logout route
app.post("/api/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ success: false, message: "Logout failed" });
    }
    res.clearCookie("connect.sid");
    res.json({ success: true });
  });
});

app.post("/api/auth/register", upload.single("file"), async (req, res) => {
  try {
    const { bid, password, fullName } = req.body;
    const file = req.file; // file is optional

    if (!bid) return res.status(400).json({ error: "Bank ID is required" });
    if (!password)
      return res.status(400).json({ error: "Password is required" });

    const existingUser = await User.findOne({ bid });
    if (existingUser) {
      return res.status(400).json({ error: "User Bank ID already exists." });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      bid,
      fullName,
      password: hashedPassword,
    });

    if (file) {
      const secure_url = await uploadFileOnCloudinary(file.path);
      newUser.imageURL = secure_url;
      await newUser.save();
    }

    return res
      .status(200)
      .json({ message: "User registered successfully", newUser });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Something went wrong" });
  }
});

app.post("/api/auth/login", async function (req, res) {
  const data = req.body;
  const { bankId, password } = data;
  console.log("This route is working fine...");
  console.log(data);

  if (!bankId) {
    return res
      .json({ error: "Bank ID is required", success: false })
      .status(400);
  }
  if (!password) {
    return res
      .json({ error: "Password is required", success: false })
      .status(400);
  }

  // To check if User exist in the database
  const existingUser = await User.findOne({ bid: bankId });
  if (!existingUser) {
    return res
      .json({ error: "User with Bank ID does not exist.", success: false })
      .status(400);
  }

  const isPasswordCorrect = await bcrypt.compare(
    password,
    existingUser.password
  );
  // const incorrectPassword = !(existingUser.password === password);

  console.log(isPasswordCorrect);
  if (!isPasswordCorrect) {
    return res
      .json({
        error: "The password you entered is incorrect  .",
        success: false,
      })
      .status(400);
  }

  req.session.userId = existingUser._id;

  res
    .json({
      message: "Logged in successfully",
      userId: req.session.userId,
      success: true,
    })
    .status(200);
});

app.get("/api/profile", async function (req, res) {
  const userId = req?.session?.userId;

  if (userId) {
    const user = await User.findById(userId).select("-password");

    return res.json({
      user,
      message: `User exist in session with the user id: ${userId}`,
    });
  } else {
    return res.json({
      message: `User does not exist in session with userid`,
    });
  }
});

// --- Start server ---
app.listen(PORT, () => {
  console.log(`App is running on ${PROTOCOL}://${HOST}:${PORT}`);
});
