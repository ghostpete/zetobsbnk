import path from "path";
import url from "url";
import express from "express";
import session from "express-session";

const HOST = process.env.HOST || "localhost";
const PORT = process.env.PORT || 4000;
const PROTOCOL = "http";

const __filename = url.fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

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
  res.render("login");
});

// ✅ Protect dashboard
app.get("/dashboard", (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  res.render("dashboard", { user: req.session.user });
});

// ✅ Login route
app.post("/api/login/", (req, res) => {
  const { bankId, password } = req.body;

  if (bankId === DUMMY_BANK_ID && password === DUMMY_PASSWORD) {
    req.session.user = { bankId };
    res.json({ success: true });
  } else {
    res.json({ success: false });
  }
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

// --- Start server ---
app.listen(PORT, () => {
  console.log(`App is running on ${PROTOCOL}://${HOST}:${PORT}`);
});
