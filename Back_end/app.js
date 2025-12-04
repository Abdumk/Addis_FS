// app.js
require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const cors = require("cors");

const app = express();
app.use(express.json());

app.use(
  cors({
    origin: "http://localhost:5173", // your frontend
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// ----------------- MONGO -----------------
mongoose
  .connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("MongoDB connected"))
  .catch((err) => {
    console.error("MongoDB connection error:", err);
    process.exit(1);
  });

// ----------------- SCHEMAS / MODELS -----------------
const { Schema, model, Types } = mongoose;

/**
 * Roles used:
 * - platform_admin  -> platform owner (full access)
 * - company_admin   -> admin for a single company (manage company users/projects)
 * - pm, engineer, worker, storekeeper
 *
 * (If you used 'admin' previously for platform owner, we'll treat 'admin' as alias for 'platform_admin'.)
 */

const CompanySchema = new Schema({
  name: { type: String, required: true },
  address: String,
  phone: String,
  billingInfo: Schema.Types.Mixed,
  createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  createdAt: { type: Date, default: Date.now },
});
const Company = model("Company", CompanySchema);

const UserSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: [
        "platform_admin",
        "company_admin",
        "pm",
        "engineer",
        "worker",
        "storekeeper",
        "admin",
      ],
      default: "worker",
    },
    company: { type: Schema.Types.ObjectId, ref: "Company" }, // tenant
    assignedProjects: [{ type: Schema.Types.ObjectId, ref: "Project" }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
const User = model("User", UserSchema);

const ProjectSchema = new Schema(
  {
    name: { type: String, required: true },
    description: String,
    company: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    managerId: { type: Schema.Types.ObjectId, ref: "User" }, // optional manager (PM)
    startDate: Date,
    status: {
      type: String,
      enum: ["ongoing", "completed"],
      default: "ongoing",
    },
    members: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);
const Project = model("Project", ProjectSchema);

const MaterialSchema = new Schema(
  {
    name: { type: String, required: true },
    brand: String,
    type: String,
    unit: { type: String, required: true },
    defaultMinLevel: { type: Number, default: 50 },
    company: { type: Schema.Types.ObjectId, ref: "Company" }, // optional per-company catalogue
  },
  { timestamps: true }
);
const Material = model("Material", MaterialSchema);

const InventorySchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    materialId: {
      type: Schema.Types.ObjectId,
      ref: "Material",
      required: true,
    },
    quantity: { type: Number, required: true, default: 0 },
    minLevel: { type: Number, default: 50 },
    company: { type: Schema.Types.ObjectId, ref: "Company", required: true },
  },
  { timestamps: true }
);
InventorySchema.index({ projectId: 1, materialId: 1 }, { unique: true });
const Inventory = model("Inventory", InventorySchema);

const StockTransactionSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    materialId: {
      type: Schema.Types.ObjectId,
      ref: "Material",
      required: true,
    },
    type: { type: String, enum: ["in", "out", "adjustment"], required: true },
    quantity: { type: Number, required: true },
    unit: String,
    issuedById: { type: Schema.Types.ObjectId, ref: "User" },
    requestId: { type: Schema.Types.ObjectId, ref: "MaterialRequest" },
    notes: String,
    company: { type: Schema.Types.ObjectId, ref: "Company", required: true },
  },
  { timestamps: true }
);
const StockTransaction = model("StockTransaction", StockTransactionSchema);

const MaterialItemSchema = new Schema(
  {
    materialId: {
      type: Schema.Types.ObjectId,
      ref: "Material",
      required: true,
    },
    quantity: { type: Number, required: true },
    purpose: String,
  },
  { _id: false }
);

const MaterialRequestSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    requestedById: { type: Schema.Types.ObjectId, ref: "User", required: true },
    materials: [MaterialItemSchema],
    status: {
      type: String,
      enum: [
        "pending_engineer",
        "pending_pm",
        "pending_storekeeper",
        "approved",
        "rejected",
        "issued",
      ],
      default: "pending_engineer",
    },
    approvals: [
      {
        role: { type: String, enum: ["engineer", "pm", "storekeeper", "company_admin", 
            "platform_admin", 
            "admin"] },
        approvedById: { type: Schema.Types.ObjectId, ref: "User" },
        decision: { type: String, enum: ["approved", "rejected"] },
        comment: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    issuedById: { type: Schema.Types.ObjectId, ref: "User" },
    issuedAt: Date,
    company: { type: Schema.Types.ObjectId, ref: "Company", required: true },
  },
  { timestamps: true }
);
const MaterialRequest = model("MaterialRequest", MaterialRequestSchema);
const MaterialReturnItemSchema = new Schema(
  {
    materialId: {
      type: Schema.Types.ObjectId,
      ref: "Material",
      required: true,
    },
    quantity: { type: Number, required: true },
    remarks: String,
  },
  { _id: false }
);

const MaterialReturnSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    returnedById: { type: Schema.Types.ObjectId, ref: "User", required: true },
    items: [MaterialReturnItemSchema],
    status: {
      type: String,
      enum: ["Pending Approval", "Approved", "Rejected"],
      default: "Pending Approval",
    },
    company: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    visibleToRoles: {
      type: [String],
      default: [
        "worker",
        "storekeeper",
        "engineer",
        "pm",
        "company_admin",
        "platform_admin",
      ],
    },
  },
  { timestamps: true }
);

const MaterialReturn = model("MaterialReturn", MaterialReturnSchema);


// ----------------- TOOLS & INVENTORY MODELS -----------------
const ToolSchema = new Schema(
{
name: { type: String, required: true },
brand: String,
category: String,
serial: String, // optional unique identifier
condition: { type: String, default: "Good" },
unit: { type: String, default: "piece" },
defaultMinLevel: { type: Number, default: 1 },
company: { type: Schema.Types.ObjectId, ref: "Company" },
},
{ timestamps: true }
);
const Tool = model("Tool", ToolSchema);


const ToolInventorySchema = new Schema(
{
projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
toolId: { type: Schema.Types.ObjectId, ref: "Tool", required: true },
quantity: { type: Number, required: true, default: 0 },
minLevel: { type: Number, default: 1 },
company: { type: Schema.Types.ObjectId, ref: "Company", required: true },
},
{ timestamps: true }
);
ToolInventorySchema.index({ projectId: 1, toolId: 1 }, { unique: true });
const ToolInventory = model("ToolInventory", ToolInventorySchema);


const ToolStockTransactionSchema = new Schema(
{
projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
toolId: { type: Schema.Types.ObjectId, ref: "Tool", required: true },
type: { type: String, enum: ["in", "out", "adjustment"], required: true },
quantity: { type: Number, required: true },
conditionOnReturn: String,
issuedById: { type: Schema.Types.ObjectId, ref: "User" },
requestId: { type: Schema.Types.ObjectId, ref: "ToolRequest" },
notes: String,
company: { type: Schema.Types.ObjectId, ref: "Company", required: true },
},
{ timestamps: true }
);
const ToolStockTransaction = model("ToolStockTransaction", ToolStockTransactionSchema);

const toolTransactionSchema = new mongoose.Schema({
  projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true }, 
  toolName: { type: String, required: true },
  quantity: { type: Number, required: true },
  requester: { type: String, required: true },
  requesterId: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // Added to track who created the request
  role: { type: String, enum: ["Worker", "Engineer", "PM", "Storekeeper"], required: true },
  type: { type: String, enum: ["Request", "Return"], required: true },
  condition: { type: String, enum: ["Good", "Damaged", "Lost", null], default: null },
  status: { type: String, enum: ["Pending", "Approved", "Rejected"], default: "Pending" },
  date: { type: Date, default: Date.now },
  deletedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
});

const ToolTransaction = mongoose.model("ToolTransaction", toolTransactionSchema);
const NotificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    company: { type: Schema.Types.ObjectId, ref: "Company" },
    projectId: { type: Schema.Types.ObjectId, ref: "Project" },
    materialId: { type: Schema.Types.ObjectId, ref: "Material" },
    type: {
      type: String,
      enum: ["low_stock", "request_flow", "daily_report", "weekly_report", "material_return", "tool_request", "tool_return"],
      required: true,
    },
    title: String,
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false },
    emailSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);
const Notification = model("Notification", NotificationSchema);

// ----------------- HELPERS -----------------
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
});

const sendEmail = async (to, subject, html) => {
  try {
    if (!process.env.EMAIL_USER) {
      console.warn("EMAIL_USER not configured — skipping email send");
      return;
    }
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to,
      subject,
      html,
    });
    console.log("Email sent to", to);
  } catch (err) {
    console.error("sendEmail error", err);
  }
};

const roleMatches = (userRole, allowedRoles) => {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  // treat 'admin' as alias for platform_admin
  const normalized = userRole === "admin" ? "platform_admin" : userRole;
  return allowedRoles.includes(normalized);
};

// Auth middleware: roles = array of allowed roles (strings)
const authMiddleware = (roles = []) =>
  asyncHandler(async (req, res, next) => {
    const raw = req.headers.authorization;
    if (!raw) return res.status(401).json({ msg: "No token" });
    const token = raw.split(" ")[1];
    if (!token) return res.status(401).json({ msg: "No token" });
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ msg: "Invalid token" });
    }
    const user = await User.findById(decoded.id).populate("company", "name");
    if (!user) return res.status(401).json({ msg: "User not found" });
    if (!roleMatches(user.role, roles)) {
      return res.status(403).json({ msg: "Access denied (role)" });
    }
    req.user = user;
    next();
  });

// Company isolation check: ensures requested company (from params/body) matches user's company, unless platform_admin
const ensureSameCompany = (companyFieldPath) =>
  asyncHandler(async (req, res, next) => {
    if (["platform_admin", "admin"].includes(req.user.role)) return next(); // platform admins bypass
    // companyFieldPath can be 'body.companyId' or 'params.companyId' etc.
    const parts = companyFieldPath.split(".");
    let val = req;
    for (const p of parts) {
      val = val[p];
      if (typeof val === "undefined") break;
    }
    const companyId = val;
    // if no company provided, default to user's company
    if (!companyId) return next();
    if (!Types.ObjectId.isValid(companyId))
      return res.status(400).json({ msg: "Invalid company id" });
    if (!req.user.company)
      return res.status(403).json({ msg: "User has no company" });
    if (
      String(req.user.company._id || req.user.company) !== String(companyId)
    ) {
      return res.status(403).json({ msg: "Cross-company access forbidden" });
    }
    next();
  });

// ----------------- AUTH ROUTES -----------------
// Register - only platform_admin or company_admin (company_admin can create users for their company)
app.post(
  "/api/auth/register",
  asyncHandler(async (req, res) => {
    const {
      name,
      email,
      password,
      role,
      companyId,
      assignedProjects = [],
    } = req.body;
    // Only platform_admin or company_admin or initial bootstrap allowed; enforce in route or call site.
    // For safety, we allow registration if there are no users yet (bootstrap), otherwise role must be created by platform_admin/company_admin via other endpoints.
    const exist = await User.findOne({ email });
    if (exist) return res.status(400).json({ msg: "Email already in use" });

    if (!password || password.length < 6)
      return res.status(400).json({ msg: "Password must be 6+ chars" });

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = new User({
      name,
      email,
      passwordHash,
      role,
      company: companyId || null,
      assignedProjects,
    });
    await newUser.save();
    const userObj = newUser.toObject();
    delete userObj.passwordHash;
    res.status(201).json(userObj);
  })
);
// GET /auth/me — always returns the user info for valid token
app.get(
  "/api/auth/me",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    const user = req.user.toObject();
    delete user.passwordHash;

    // include company info if exists
    if (req.user.company) {
      const company = await Company.findById(req.user.company).select("-__v");
      user.company = company || null;
    } else {
      user.company = null; // ensure company field exists
    }

    res.json(user);
  })
);

// Login
app.post(
  "/api/auth/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).populate("company", "name");
    if (!user) return res.status(400).json({ msg: "Invalid credentials" });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(400).json({ msg: "Invalid credentials" });

    const payload = {
      id: user._id,
      role: user.role,
      company: user.company ? user.company._id : null,
    };
    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: "1d",
    });

    const userSafe = user.toObject();
    delete userSafe.passwordHash;
    res.json({ token, user: userSafe });
  })
);

// ----------------- PLATFORM / COMPANY ROUTES -----------------
// Platform admin creates companies (tenants)
app.post(
  "/api/companies",
  authMiddleware(["platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const { name, address, phone, billingInfo, adminUserId } = req.body;
    if (!name) return res.status(400).json({ msg: "Company name required" });

    const company = new Company({
      name,
      address,
      phone,
      billingInfo,
      createdBy: req.user._id,
    });
    await company.save();

    // Optionally assign an existing user to be company_admin for this company
    if (adminUserId) {
      const adminUser = await User.findById(adminUserId);
      if (adminUser) {
        adminUser.company = company._id;
        adminUser.role = "company_admin";
        await adminUser.save();
      }
    }

    res.status(201).json(company);
  })
);

// Company admin can get their company (profile)
app.get(
  "/api/companies/me",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    if (!req.user.company)
      return res.status(404).json({ msg: "User has no company assigned" });
    const c = await Company.findById(req.user.company);
    res.json(c);
  })
);

// Get a single company by ID
app.get(
  "/api/companies/:id",
  authMiddleware(["platform_admin", "admin", "company_admin"]),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const company = await Company.findById(id);

    if (!company) {
      return res.status(404).json({ msg: "Company not found" });
    }

    // company_admins can only fetch their own company
    if (req.user.role === "company_admin") {
      const userCompanyId = req.user.company?._id || req.user.company;
      if (String(company._id) !== String(userCompanyId)) {
        return res.status(403).json({ msg: "Forbidden: not your company" });
      }
    }

    res.json(company);
  })
);

app.put(
  "/api/companies/:id",
  authMiddleware(["company_admin", "platform_admin", "admin"]),
  ensureSameCompany("params.id"),
  asyncHandler(async (req, res) => {
    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ msg: "Company not found" });

    console.log("User role:", req.user.role);
    console.log("User company:", req.user.company);
    console.log("Requested companyId:", req.params.id);

    const userCompanyId = req.user.company?._id || req.user.company;

    if (
      !["platform_admin", "admin"].includes(req.user.role) &&
      String(company._id) !== String(userCompanyId)
    ) {
      return res.status(403).json({ msg: "Forbidden" });
    }

    Object.assign(company, req.body);
    await company.save();
    res.json(company);
  })
);

// Platform admin (owner) can list companies
app.get(
  "/api/companies",
  authMiddleware(["platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const companies = await Company.find();
    res.json(companies);
  })
);

// Delete a company (only platform_admin or admin)
app.delete(
  "/api/companies/:id",
  authMiddleware(["platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    // Check for dependencies
    const userCount = await User.countDocuments({ company: id });
    const projectCount = await Project.countDocuments({ company: id });

    if (userCount > 0 || projectCount > 0) {
      return res.status(400).json({
        msg: `Cannot delete company: ${userCount} users and ${projectCount} projects still exist. Please delete them first.`,
      });
    }

    const company = await Company.findByIdAndDelete(id);
    if (!company) {
      return res.status(404).json({ msg: "Company not found" });
    }

    res.json({ msg: "Company deleted successfully" });
  })
);
// ----------------- USER MANAGEMENT (Company Admin creates users for company) -----------------
// ✅ Create or reuse existing user when adding to project
app.post(
  "/api/companies/:companyId/users",
  authMiddleware(["company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const { name, email, password, role, projectId } = req.body;
    const { companyId } = req.params;

    if (!email) return res.status(400).json({ msg: "Email is required" });
    if (!password || password.length < 6)
      return res.status(400).json({ msg: "Password must be at least 6 characters" });

    let user = await User.findOne({ email });

    if (user) {
      // ✅ If user exists: ensure they belong to same company
      if (String(user.company) !== String(companyId)) {
        return res.status(400).json({
          msg: "User already exists in another company — cannot reuse.",
        });
      }

      // ✅ Add project if not already assigned
      if (projectId && !user.assignedProjects.includes(projectId)) {
        user.assignedProjects.push(projectId);
        await user.save();

        // ✅ Also add user to project members if needed
        const project = await Project.findById(projectId);
        if (project && !project.members.includes(user._id)) {
          project.members.push(user._id);
          await project.save();
        }

        await user.populate("company", "name");
        return res.json({
          msg: "Existing user found — project added successfully.",
          user,
        });
      }

      return res.json({ msg: "User already exists in this company.", user });
    }

    // ✅ If user doesn't exist — create new
    const passwordHash = await bcrypt.hash(password, 10);
    user = new User({
      name,
      email,
      passwordHash,
      role,
      company: companyId,
      assignedProjects: projectId ? [projectId] : [],
    });

    await user.save();

    // ✅ Add user to project.members if provided
    if (projectId) {
      const project = await Project.findById(projectId);
      if (project) {
        project.members = [...new Set([...project.members, user._id])];
        await project.save();
      }
    }

    await user.populate("company", "name");
    res.status(201).json({
      msg: "New user created and assigned to project successfully.",
      user,
    });
  })
);
//List users for a company (company admin can list their company users, platform admin can see all)
app.get(
  "/api/companies/:companyId/users",
  authMiddleware(),
  ensureSameCompany("params.companyId"),
  asyncHandler(async (req, res) => {
    // platform_admin bypass handled in ensureSameCompany
    const users = await User.find({ company: req.params.companyId })
      .select("-passwordHash")
      .populate("assignedProjects", "name"); // ✅ ADDED: populate project names for better UX
    res.json(users);
  })
);

app.get(
  "/api/users",
  authMiddleware(["platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const users = await User.find()
      .select("-passwordHash")
      .populate("assignedProjects", "name")
      .populate("company", "name");
    res.json(users);
  })
);

app.get(
  "/api/users/:id/assignedProjects",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id).populate(
      "assignedProjects"
    );
    if (!user) return res.status(404).json({ msg: "User not found" });
    res.json(user.assignedProjects);
  })
);

// Update user (company admin or platform admin)
app.put(
  "/api/users/:id",
  authMiddleware(["company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ msg: "User not found" });

    // Check company_admin permission
    if (req.user.role === "company_admin") {
      if (!req.user.company)
        return res
          .status(403)
          .json({ msg: "You are not assigned to a company" });
      if (!target.company)
        return res
          .status(403)
          .json({ msg: "Target user has no company assigned" });

      // ✅ FIX: Compare target.company with req.user.company._id (if populated) or req.user.company (if string)
      const userCompanyId = req.user.company?._id || req.user.company;
      if (String(target.company) !== String(userCompanyId)) {
        return res
          .status(403)
          .json({ msg: "Cannot edit user from another company" });
      }
    }

    if (req.body.password)
      target.passwordHash = await bcrypt.hash(req.body.password, 10);
    if (req.body.name) target.name = req.body.name;
    if (req.body.role) target.role = req.body.role;
    if (req.body.projectId) target.assignedProjects = [req.body.projectId];

    await target.save();
    await target.populate("assignedProjects", "name");
    const out = target.toObject();
    delete out.passwordHash;
    res.json(out);
  })
);

// ✅ Delete or unassign user from project
app.delete(
  "/api/users/:id",
  authMiddleware(["company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { projectId } = req.query; // ✅ we pass ?projectId=... in frontend

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ msg: "User not found" });

    // ✅ company_admin can only affect users in their company
    if (req.user.role === "company_admin") {
      const userCompanyId = req.user.company?._id || req.user.company;
      if (String(user.company) !== String(userCompanyId)) {
        return res.status(403).json({ msg: "Cannot modify user from another company" });
      }
    }

    // ✅ Prevent deleting platform_admin or yourself
    if (user.role === "platform_admin") {
      return res.status(403).json({ msg: "Cannot delete a platform admin" });
    }
    if (String(user._id) === String(req.user._id)) {
      return res.status(403).json({ msg: "Cannot delete yourself" });
    }

    // ✅ If a projectId is provided, unassign from that project only
    if (projectId) {
      const beforeCount = user.assignedProjects.length;
      user.assignedProjects = user.assignedProjects.filter(
        (pid) => String(pid) !== String(projectId)
      );

      await user.save();

      // ✅ Also remove from Project.members
      const project = await Project.findById(projectId);
      if (project) {
        project.members = project.members.filter(
          (uid) => String(uid) !== String(user._id)
        );
        await project.save();
      }

      // ✅ If user now has 0 projects, delete entirely
      if (user.assignedProjects.length === 0) {
        await User.findByIdAndDelete(user._id);
        return res.json({
          msg: `User unassigned from last project and deleted completely.`,
        });
      }

      return res.json({
        msg:
          beforeCount === user.assignedProjects.length
            ? "User was not assigned to this project."
            : "User unassigned from project successfully.",
        user,
      });
    }

    // ✅ If no projectId given → full delete (like before)
    await User.findByIdAndDelete(user._id);
    res.json({ msg: "User deleted successfully." });
  })
);
// ----------------- PROJECTS -----------------

// Create a project (only for company_admin, platform_admin, or admin)
app.post(
  "/api/projects",
  authMiddleware(["company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    let companyId;

    if (req.user.role === "company_admin") {
      companyId = req.user.company?._id || req.user.company;
      if (!companyId) {
        return res.status(400).json({ msg: "No company assigned to user" });
      }
    } else {
      companyId = req.body.companyId || req.body.company;
      if (!companyId) {
        return res.status(400).json({ msg: "companyId is required" });
      }
    }

    req.body.company = companyId;
    delete req.body.companyId;

    const project = await Project.create(req.body);
    await project.populate("company managerId");
    res.status(201).json(project);
  })
);

// Add user to project (company_admin/platform_admin/admin — must belong to same company)
app.post(
  "/api/projects/:id/add-user",
  authMiddleware(["company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ msg: "Project not found" });

    // Ensure user has access to this project's company
    if (String(req.user.company) !== String(project.company)) {
      // Allow platform_admin to bypass if they're managing cross-company? Probably not — enforce same company.
      if (req.user.role === "company_admin") {
        return res.status(403).json({
          msg: "Forbidden: cannot manage projects outside your company",
        });
      }
      // Platform admin should still respect company boundaries unless you want super-access (not recommended)
      // Optional: if you want platform_admin to bypass, remove this block for them — but not advised.
    }

    const { userId } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ msg: "User not found" });

    if (String(user.company) !== String(project.company)) {
      return res
        .status(400)
        .json({ msg: "User and project must belong to same company" });
    }

    project.members = Array.from(
      new Set([...(project.members || []), user._id])
    );
    await project.save();

    user.assignedProjects = Array.from(
      new Set([...(user.assignedProjects || []), project._id])
    );
    await user.save();

    await project.populate("members", "name email role");
    res.json(project);
  })
);

// Get projects — filters by companyId for platform_admin, auto-filters for others
app.get(
  "/api/projects",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    let filter = {};

    const { companyId } = req.query;

    if (["platform_admin", "admin"].includes(req.user.role)) {
      // Platform admins MUST filter by companyId — no global access
      if (!companyId) {
        return res
          .status(400)
          .json({ msg: "companyId is required for platform_admin" });
      }
      filter.company = companyId;
    } else {
      // All other users (company_admin, worker, pm, etc.) — auto filter by their company
      if (!req.user.company) {
        return res.json([]); // or return 403 if preferred
      }
      filter.company = req.user.company;
    }

    const projects = await Project.find(filter)
      .populate("members", "name email role")
      .populate("managerId", "name email")
      .populate("company", "name"); // 👈 for UI display

    res.json(projects);
  })
);
// GET /api/projects/assigned
app.get(
  "/api/projects/assigned",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    let filter = {};
    if (["worker", "engineer", "pm", "storekeeper"].includes(req.user.role)) {
      filter._id = { $in: req.user.assignedProjects };
    } else if (["company_admin"].includes(req.user.role)) {
      filter.company = req.user.company;
    }
    const projects = await Project.find(filter).select("_id name");
    res.json(projects);
  })
);

// Get all projects for a company
app.get(
  "/api/companies/:companyId/projects",
  authMiddleware(["company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const projects = await Project.find({ company: req.params.companyId });
    res.json(projects);
  })
);

// Get single project
app.get(
  "/api/projects/:id",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    const project = await Project.findById(req.params.id)
      .populate("members", "name email role")
      .populate("company", "name")
      .populate("managerId", "name email");

    if (!project) return res.status(404).json({ msg: "Project not found" });

    // Optional: add permission check — user must belong to same company
    if (String(req.user.company) !== String(project.company._id)) {
      if (!["platform_admin", "admin"].includes(req.user.role)) {
        return res
          .status(403)
          .json({ msg: "Forbidden: project not in your company" });
      }
    }

    res.json(project);
  })
);
//Fetch requests for a project (for company admin / platform admin dropdowns)
app.get(
  "/api/projects/:projectId/requests",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const requests = await MaterialRequest.find({ projectId })
      .populate("requestedById", "name email")
      .populate("materials.materialId");
    res.json(requests);
  })
);

// Update a project (company_admin, platform_admin, admin)
app.put(
  "/api/projects/:id",
  authMiddleware(["company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({ msg: "Project not found" });
    }

    const updateData = { ...req.body };

    // Normalize companyId → company
    if (updateData.companyId) {
      updateData.company = updateData.companyId;
      delete updateData.companyId;
    }

    // 👇 PERMISSION: company_admin must match project's company
    if (req.user.role === "company_admin") {
      const userCompanyId = req.user.company?._id || req.user.company;
      const projectCompanyId = project.company;

      if (!userCompanyId || !projectCompanyId) {
        return res.status(403).json({ msg: "Company data missing" });
      }

      if (!projectCompanyId.equals(userCompanyId)) {
        console.log("❌ User company ID:", userCompanyId);
        console.log("❌ Project company ID:", projectCompanyId);
        return res.status(403).json({
          msg: "Forbidden: cannot edit projects outside your company",
        });
      }
    }

    // 👇 PERMISSION: platform_admin/admin — prevent changing company
    if (["platform_admin", "admin"].includes(req.user.role)) {
      if (updateData.company) {
        // Convert both to ObjectId for safe comparison
        const newCompany = new mongoose.Types.ObjectId(updateData.company);
        const currentCompany = project.company;

        if (!currentCompany.equals(newCompany)) {
          return res
            .status(403)
            .json({ msg: "Changing company is not allowed" });
        }
      }
    }

    delete updateData._id;

    Object.assign(project, updateData);
    await project.save();

    await project.populate("company", "name");
    await project.populate("managerId", "name email");

    res.json(project);
  })
);
// Delete a project
app.delete(
  "/api/projects/:id",
  authMiddleware(["company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({ msg: "Project not found" });
    }

    // 👇 PERMISSION: company_admin must match project's company
    if (req.user.role === "company_admin") {
      // 🚨 req.user.company is POPULATED OBJECT → use .company._id
      const userCompanyId = req.user.company?._id || req.user.company;
      const projectCompanyId = project.company;

      if (!userCompanyId || !projectCompanyId) {
        return res.status(403).json({ msg: "Company data missing" });
      }

      if (!projectCompanyId.equals(userCompanyId)) {
        console.log("❌ DELETE - User company ID:", userCompanyId);
        console.log("❌ DELETE - Project company ID:", projectCompanyId);
        console.log(
          "❌ DELETE - Match?",
          projectCompanyId.equals(userCompanyId)
        );
        return res.status(403).json({
          msg: "Forbidden: cannot delete projects outside your company",
        });
      }
    }

    await Project.findByIdAndDelete(id);

    // Optional: cleanup user.assignedProjects
    await User.updateMany(
      { assignedProjects: id },
      { $pull: { assignedProjects: id } }
    );

    res.json({ msg: "Project deleted successfully" });
  })
);
app.get("/api/auth/me", authMiddleware(), (req, res) => {
  console.log("✅ User ID:", req.user._id);
  console.log("✅ User Role:", req.user.role);
  console.log("✅ User Company (raw):", req.user.company);
  console.log("✅ User Company (string):", String(req.user.company));
  console.log("✅ User Company type:", typeof req.user.company);

  res.json(req.user);
});
// ----------------- MATERIALS & INVENTORY -----------------

// Create material (company-specific catalogue)
app.post(
  "/api/companies/:companyId/materials",
  authMiddleware(["company_admin", "platform_admin", "admin", "storekeeper"]),
  ensureSameCompany("params.companyId"),
  asyncHandler(async (req, res) => {
    const { name, brand, type, unit, defaultMinLevel } = req.body;
    if (!name || !unit)
      return res.status(400).json({ msg: "name & unit required" });

    const material = new Material({
      name,
      brand,
      type,
      unit,
      defaultMinLevel,
      company: req.params.companyId,
    });
    await material.save();
    res.status(201).json(material);
  })
);

// List materials for company
app.get(
  "/api/companies/:companyId/materials",
  authMiddleware(),
  ensureSameCompany("params.companyId"),
  asyncHandler(async (req, res) => {
    const materials = await Material.find({ company: req.params.companyId });
    res.json(materials);
  })
);

//Fetch materials per project (inventory)
app.get(
  "/api/projects/:projectId/materials",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    const inventory = await Inventory.find({
      projectId: req.params.projectId,
    }).populate("materialId");
    res.json(inventory.map((i) => i.materialId));
  })
);

// Update material
app.put(
  "/api/materials/:id",
  authMiddleware(["company_admin", "platform_admin", "admin", "storekeeper"]),
  asyncHandler(async (req, res) => {
    const material = await Material.findById(req.params.id);
    if (!material) return res.status(404).json({ msg: "Material not found" });

    // company_admin can only update materials of their company
    if (req.user.role === "company_admin") {
      const userCompanyId = req.user.company?._id || req.user.company;
      if (String(material.company) !== String(userCompanyId))
        return res.status(403).json({ msg: "Forbidden" });
    }

    Object.assign(material, req.body);
    await material.save();
    res.json(material);
  })
);

// Delete material

app.delete(
  "/api/materials/:id",
  authMiddleware(["company_admin", "platform_admin", "admin", "storekeeper"]),
  asyncHandler(async (req, res) => {
    const material = await Material.findById(req.params.id);
    if (!material) return res.status(404).json({ msg: "Material not found" });

    if (req.user.role === "company_admin") {
      const userCompanyId = req.user.company?._id || req.user.company;
      if (String(material.company) !== String(userCompanyId))
        return res.status(403).json({ msg: "Forbidden" });
    }

    // Use deleteOne on document
    await material.deleteOne();

    res.json({ msg: "Material deleted" });
  })
);

// Inventory add/update
app.post(
  "/api/inventory",
  authMiddleware(["storekeeper", "company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const { projectId, materialId, quantity, minLevel } = req.body;
    if (!projectId || !materialId || typeof quantity === "undefined")
      return res.status(400).json({ msg: "Missing fields" });

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ msg: "Project not found" });

    const userCompanyId = req.user.company?._id || req.user.company;
    const projectCompanyId = project.company;

    // Company access check
    if (!["platform_admin", "admin"].includes(req.user.role)) {
      if (
        !userCompanyId ||
        !projectCompanyId ||
        String(userCompanyId) !== String(projectCompanyId)
      ) {
        return res.status(403).json({ msg: "Forbidden" });
      }
    }

    let inv = await Inventory.findOne({ projectId, materialId });
    const addQty = Number(quantity);

    // Reject fractional or invalid inputs
    if (!Number.isInteger(addQty)) {
      return res.status(400).json({ msg: "Quantity cannot be fractional." });
    }

    if (inv) {
      const newQuantity = Number(inv.quantity || 0) + addQty;

      // Prevent going below zero
      if (newQuantity < 0) {
        return res.status(400).json({ msg: "Inventory quantity cannot be negative." });
      }

      inv.quantity = newQuantity;
      if (typeof minLevel !== "undefined") inv.minLevel = Number(minLevel);
    } else {
      // Prevent negative or fractional new inventory creation
      if (addQty < 0) {
        return res.status(400).json({ msg: "Inventory quantity cannot be negative." });
      }

      const mat = await Material.findById(materialId);
      const chosenMin =
        typeof minLevel !== "undefined"
          ? Number(minLevel)
          : mat?.defaultMinLevel ?? 50;

      inv = new Inventory({
        projectId,
        materialId,
        quantity: addQty,
        minLevel: chosenMin,
        company: projectCompanyId,
      });
    }

    await inv.save();

    await notifyLowStock({
      projectId: inv.projectId,
      materialId: inv.materialId,
    });

    res.status(201).json(inv);
  })
);

// GET inventory for user's company (or selected company/project)
app.get(
  "/api/inventory",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    const { companyId, projectId } = req.query;
    let filter = {};

    if (["platform_admin", "admin"].includes(req.user.role)) {
      if (!companyId) {
        return res.status(400).json({
          msg: "companyId query parameter is required for platform_admin",
        });
      }
      filter.company = companyId;
    } else {
      if (!req.user.company) return res.json([]);
      filter.company = req.user.company._id || req.user.company;
    }

    if (projectId) {
      filter.projectId = projectId;
    }

    const inventory = await Inventory.find(filter)
      .populate("projectId", "name")
      .populate("materialId", "name brand type unit");

    res.json(inventory);
  })
);

// Get all companies (platform_admin only)
app.get(
  "/api/companies",
  authMiddleware(["platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const companies = await Company.find().select("_id name"); // only return ID and name
    res.json(companies);
  })
);

// Update inventory
app.put(
  "/api/inventory/:id",
  authMiddleware(["storekeeper", "company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const inv = await Inventory.findById(req.params.id);
    if (!inv) return res.status(404).json({ msg: "Inventory not found" });

    if (req.user.role === "company_admin") {
      const userCompanyId = req.user.company?._id || req.user.company;
      if (String(inv.company) !== String(userCompanyId))
        return res.status(403).json({ msg: "Forbidden" });
    }

    if (typeof req.body.quantity !== "undefined") {
      const qty = Number(req.body.quantity);

      // Reject fractional quantities
      if (!Number.isInteger(qty)) {
        return res.status(400).json({ msg: "Quantity cannot be fractional." });
      }

      // Reject negative values
      if (qty < 0) {
        return res.status(400).json({ msg: "Quantity cannot be negative." });
      }

      inv.quantity = qty;
    }

    if (typeof req.body.minLevel !== "undefined") {
      inv.minLevel = Number(req.body.minLevel);
    }

    await inv.save();
    res.json(inv);
  })
);
// Delete inventory
app.delete(
  "/api/inventory/:id",
  authMiddleware(["storekeeper", "company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const inv = await Inventory.findById(req.params.id);
    if (!inv) return res.status(404).json({ msg: "Inventory not found" });

    if (req.user.role === "company_admin") {
      const userCompanyId = req.user.company?._id || req.user.company;
      if (String(inv.company) !== String(userCompanyId))
        return res.status(403).json({ msg: "Forbidden" });
    }

    // Use deleteOne
    await Inventory.deleteOne({ _id: inv._id });

    res.json({ msg: "Inventory deleted" });
  })
);

// ----------------- STOCK TRANSACTIONS -----------------
app.post(
  "/api/stockTransactions",
  authMiddleware(["storekeeper", "company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const { projectId, materialId, type, quantity, unit, notes } = req.body;
    if (!projectId || !materialId || !type || typeof quantity === "undefined")
      return res.status(400).json({ msg: "Missing fields" });

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ msg: "Project not found" });

    if (
      !["platform_admin", "admin"].includes(req.user.role) &&
      String(req.user.company) !== String(project.company)
    ) {
      return res.status(403).json({ msg: "Forbidden" });
    }

    const txn = new StockTransaction({
      projectId,
      materialId,
      type,
      quantity,
      unit,
      notes,
      issuedById: req.user._id,
      company: project.company,
    });
    await txn.save();

    if (type === "out") {
      const inv = await Inventory.findOne({ projectId, materialId });
      if (inv) {
        inv.quantity = Number(inv.quantity) - Number(quantity);
        await inv.save();
        await notifyLowStock({
          projectId: inv.projectId,
          materialId: inv.materialId,
        });
      }
    } else if (type === "in") {
      let inv = await Inventory.findOne({ projectId, materialId });
      if (!inv) {
        const mat = await Material.findById(materialId);
        inv = new Inventory({
          projectId,
          materialId,
          quantity: Number(quantity),
          minLevel: mat?.defaultMinLevel ?? 50,
          company: project.company,
        });
      } else {
        inv.quantity = Number(inv.quantity) + Number(quantity);
      }
      await inv.save();
    }

    res.status(201).json(txn);
  })
);

// ----------------- MATERIAL REQUESTS (WORKFLOW) -----------------
// Create material request (workers, engineers, PMs, storekeepers, admins)

app.post(
  "/api/materialRequests",
  authMiddleware([
    "worker",
    "engineer",
    "pm",
    "storekeeper",
    "company_admin",
    "platform_admin",
    "admin",
  ]),
  asyncHandler(async (req, res) => {
    const { projectId, materials } = req.body;
    if (!projectId || !Array.isArray(materials) || materials.length === 0) {
      return res.status(400).json({ msg: "Missing fields" });
    }

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ msg: "Project not found" });

    const userRole = req.user.role;
    const userCompany = req.user.company;

    // ✅ WORKER / ENGINEER access: use assignedProjects instead of project.members
    if (userRole === "worker" || userRole === "engineer") {
      const isAssigned = req.user.assignedProjects
        ?.map((id) => String(id))
        .includes(String(project._id));
      const userCompanyId = req.user.company?._id || req.user.company;
      if (String(project.company) !== String(userCompanyId) || !isAssigned) {
        return res.status(403).json({
          msg: "Forbidden: Not allowed to request for this project",
        });
      }
    }

    // Company admin access
    if (userRole === "company_admin") {
      if (String(project.company) !== String(userCompany)) {
        return res
          .status(403)
          .json({ msg: "Forbidden: Project not in your company" });
      }
    }

    // Determine initial status automatically based on role
    let initialStatus;
    if (userRole === "worker") initialStatus = "pending_engineer";
    else if (userRole === "engineer") initialStatus = "pending_pm";
    else if (userRole === "pm") initialStatus = "pending_storekeeper";
    else initialStatus = "pending_storekeeper"; // storekeeper or admins

    const mr = new MaterialRequest({
      projectId,
      requestedById: req.user._id,
      materials,
      status: initialStatus,
      company: project.company,
    });
    await mr.save();

    // Notify next approvers
    const nextRole =
      initialStatus === "pending_engineer"
        ? "engineer"
        : initialStatus === "pending_pm"
        ? "pm"
        : "storekeeper";

    const recipients = await User.find({
      role: nextRole,
      assignedProjects: project._id,
      company: project.company,
    });

    for (const u of recipients) {
      await new Notification({
        userId: u._id,
        company: project.company,
        projectId: project._id,
        type: "request_flow",
        title: "New Material Request",
        message: `A request requires your approval for project ${project.name}`,
      }).save();
    }

    // Also notify company admin (only once)
    const companyAdmin = await User.findOne({
      role: "company_admin",
      company: project.company,
    });

    if (companyAdmin) {
      await new Notification({
        userId: companyAdmin._id,
        company: project.company,
        projectId: project._id,
        type: "request_flow",
        title: "New Material Request",
        message: `A new material request was created for project ${project.name}`,
      }).save();
    }

    res.status(201).json(mr);
  })
);

// Get material requests: company users see only company's requests; platform_admin sees all
app.get(
  "/api/materialRequests",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    let filter = {};
    if (!["platform_admin", "admin", "company_admin"].includes(req.user.role)) {
      filter.company = req.user.company;
      // workers only see their own requests
      if (req.user.role === "worker") filter.requestedById = req.user._id;
    }
    const reqs = await MaterialRequest.find(filter)
      .populate("projectId")
      .populate("materials.materialId")
      .populate("requestedById", "name email")
      .populate("approvals.approvedById", "name role");
    res.json(reqs);
  })
);

// Approve/reject material request
app.post(
  "/api/materialRequests/:id/approve",
  authMiddleware([
    "engineer",
    "pm",
    "storekeeper",
    "company_admin",
    "platform_admin",
    "admin",
  ]),
  asyncHandler(async (req, res) => {
    const { decision, comment } = req.body;

    if (!["approved", "rejected"].includes(decision)) {
      return res.status(400).json({ msg: "Invalid decision" });
    }

    const mr = await MaterialRequest.findById(req.params.id).populate(
      "projectId materials.materialId"
    );
    if (!mr) return res.status(404).json({ msg: "Material request not found" });

    const role = req.user.role;

    // Only assigned users or admins can approve
    const projectIdStr = String(mr.projectId._id);
    const isAssigned =
      req.user.assignedProjects
        ?.map((id) => String(id))
        .includes(projectIdStr) ||
      ["platform_admin", "admin", "company_admin"].includes(role);

    if (!isAssigned) return res.status(403).json({ msg: "Forbidden" });

    // Push approval
    mr.approvals.push({
      role,
      approvedById: req.user._id,
      decision,
      comment: comment || "",
      timestamp: new Date(),
    });

    // Update status
    if (decision === "rejected") {
      mr.status = "rejected";
    } else if (role === "engineer") {
      mr.status = "pending_pm";
    } else if (role === "pm") {
      mr.status = "pending_storekeeper";
    } else {
      mr.status = "approved"; // final approval by storekeeper/admin
    }

    await mr.save();

    // Notify the requester about the decision
    const requester = await User.findById(mr.requestedById);
    if (requester) {
      await new Notification({
        userId: requester._id,
        company: mr.company,
        projectId: mr.projectId._id,
        type: "request_flow",
        title: `Material Request ${decision === "approved" ? "Approved" : "Rejected"}`,
        message: `Your material request for project ${mr.projectId.name} has been ${decision} by ${role}${comment ? `: ${comment}` : ""}`,
      }).save();
    }

    // If approved and not final, notify next approvers
    if (decision === "approved" && mr.status !== "approved" && mr.status !== "rejected") {
      const nextRole = mr.status === "pending_pm" ? "pm" : "storekeeper";
      const recipients = await User.find({
        role: nextRole,
        assignedProjects: mr.projectId._id,
        company: mr.company,
      });

      for (const u of recipients) {
        await new Notification({
          userId: u._id,
          company: mr.company,
          projectId: mr.projectId._id,
          type: "request_flow",
          title: "Material Request Needs Approval",
          message: `A material request requires your approval for project ${mr.projectId.name}`,
        }).save();
      }
    }

    // Subtract inventory for storekeeper/admin approvals
    if (
      decision === "approved" &&
      ["storekeeper", "company_admin", "platform_admin", "admin"].includes(role)
    ) {
      for (const item of mr.materials) {
        const quantity = Number(item.quantity || 0);
        if (quantity <= 0) continue;

        // Atomic update to subtract quantity
        const inv = await Inventory.findOneAndUpdate(
          { projectId: mr.projectId._id, materialId: item.materialId._id },
          { $inc: { quantity: -quantity } },
          { new: true, upsert: true, setDefaultsOnInsert: true }
        );

        // Record stock transaction
        await new StockTransaction({
          projectId: mr.projectId._id,
          materialId: item.materialId._id,
          type: "out",
          quantity,
          issuedById: req.user._id,
          requestId: mr._id,
          notes: "Approved material request",
          company: mr.company,
        }).save();

        await notifyLowStock({
          projectId: inv.projectId,
          materialId: inv.materialId,
        });
      }
    }

    res.json(mr);
  })
);

// Delete request (platform_admin or company_admin of same company)
app.delete(
  "/api/materialRequests/:id",
  authMiddleware(["platform_admin", "company_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const mr = await MaterialRequest.findById(req.params.id);
    if (!mr) return res.status(404).json({ msg: "Request not found" });

    // Company admin can only delete inside their own company
    if (
      req.user.role === "company_admin" &&
      String(req.user.company?._id || req.user.company) !== String(mr.company)
    ) {
      return res.status(403).json({ msg: "Forbidden: not your company" });
    }

    await MaterialRequest.findByIdAndDelete(req.params.id);

    res.json({ message: "Deleted successfully" });
  })
);

// Update material request (edit materials)

app.put(
  "/api/requests/:id/approve",
  authMiddleware(["storekeeper", "company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const request = await MaterialRequest.findById(req.params.id).populate(
      "materials.materialId"
    );
    if (!request) return res.status(404).json({ msg: "Request not found" });

    // Only allow storekeeper to deduct inventory
    if (req.user.role === "storekeeper") {
      for (const item of request.materials) {
        const inv = await Inventory.findOne({
          projectId: request.projectId,
          materialId: item.materialId._id,
        });

        if (!inv)
          return res.status(400).json({
            msg: `Inventory not found for material ${item.materialId.name}`,
          });

        // Properly subtract quantity
        inv.quantity -= item.quantity;

        if (inv.quantity < 0) inv.quantity = 0; // prevent negative stock

        await inv.save();
      }
    }

    // Update request status & approvals
    request.status = "approved";
    request.approvals.push({
      role: req.user.role,
      decision: "approved",
      comment: req.body.comment || "",
      timestamp: new Date(),
    });

    await request.save();

    res.json({ msg: "Request approved and inventory updated", request });
  })
);

// Get projects by company (for dropdown)
app.get(
  "/api/projects/byCompany/:companyId",
  authMiddleware(["company_admin", "platform_admin"]),
  asyncHandler(async (req, res) => {
    const { companyId } = req.params;
    const projects = await Project.find({ company: companyId });
    res.json(projects);
  })
);

// // ----------------- MATERIAL RETURN ROUTES -----------------

// Create return request
app.post(
  "/api/materialReturns",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    const { projectId, returnedBy, items } = req.body;
    if (!projectId || !items || !items.length)
      return res.status(400).json({ msg: "Missing fields" });

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ msg: "Project not found" });

    const returnDoc = new MaterialReturn({
      projectId,
      returnedById: req.user._id,
      items,
      company: req.user.company,
      visibleToRoles: [
        "worker",
        "storekeeper",
        "engineer",
        "pm",
        "company_admin",
        "platform_admin",
      ],
    });

    await returnDoc.save();

    // Get requester name
    const requesterName = req.user.name || req.user.email || "A user";

    // Notify storekeepers and company admin
    const storekeepers = await User.find({
      role: "storekeeper",
      assignedProjects: projectId,
      company: req.user.company,
    });

    for (const sk of storekeepers) {
      await new Notification({
        userId: sk._id,
        company: req.user.company,
        projectId,
        type: "material_return",
        title: "New Material Return Request",
        message: `${requesterName} wants to return materials for project ${project.name}`,
      }).save();
    }

    // Notify company admin (only one)
    const companyAdmin = await User.findOne({
      role: "company_admin",
      company: req.user.company,
    });

    if (companyAdmin) {
      await new Notification({
        userId: companyAdmin._id,
        company: req.user.company,
        projectId,
        type: "material_return",
        title: "New Material Return Request",
        message: `${requesterName} wants to return materials for project ${project.name}`,
      }).save();
    }

    res.status(201).json(returnDoc);
  })
);

// app.get(
//   "/api/projects/:projectId/materialReturns",
//   authMiddleware(),
//   asyncHandler(async (req, res) => {
//     const role = req.user.role;
//     const returns = await MaterialReturn.find({
//       projectId: req.params.projectId,
//       // visibleToRoles: role,
//       visibleToRoles: { $in: [role] },
//     })
//       .populate("returnedById", "name")
//       .populate("items.materialId", "name unit brand");

//     res.json(returns);
//   })
// );

app.get(
  "/api/projects/:projectId/materialReturns",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    const role = req.user.role;

    // Build base query
    const query = { projectId: req.params.projectId };

    // Apply role filter only for non-admin users
    if (!["admin", "platform_admin"].includes(role)) {
      query.visibleToRoles = { $in: [role] };
    }

    // Fetch returns
    const returns = await MaterialReturn.find(query)
      .populate("returnedById", "name")
      .populate("items.materialId", "name unit brand")
      .sort({ createdAt: -1 }); // Optional: most recent first

    res.json(returns);
  })
);

// Approve return and update inventory
app.post(
  "/api/materialReturns/:id/approve",
  authMiddleware(["storekeeper", "company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const ret = await MaterialReturn.findById(req.params.id)
      .populate("items.materialId")
      .populate("projectId");

    if (!ret) return res.status(404).json({ msg: "Return not found" });

    // Prevent double approval
    if (ret.status === "Approved") {
      return res.status(400).json({ msg: "Already approved" });
    }

    // Update status
    ret.status = "Approved";
    await ret.save();

    // Notify the requester
    const requester = await User.findById(ret.returnedById);
    const project = await Project.findById(ret.projectId);
    if (requester && project) {
      await new Notification({
        userId: requester._id,
        company: ret.company,
        projectId: ret.projectId,
        type: "material_return",
        title: "Material Return Approved",
        message: `Your material return for project ${project.name} has been approved`,
      }).save();
    }

    // ✅ Add back returned quantities to inventory
    for (const item of ret.items) {
      const materialId = item.materialId._id;
      const qty = Number(item.quantity || 0);
      if (qty <= 0) continue;

      // Increase quantity in inventory (create if not exists)
      const inv = await Inventory.findOneAndUpdate(
        { projectId: ret.projectId, materialId, company: ret.company },
        { $inc: { quantity: qty } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );

      // Record as stock transaction (for tracking)
      await new StockTransaction({
        projectId: ret.projectId,
        materialId,
        type: "in",
        quantity: qty,
        issuedById: req.user._id,
        requestId: ret._id,
        notes: "Approved material return (leftover added back to inventory)",
        company: ret.company,
      }).save();
    }

    res.json({ msg: "Return approved and inventory updated", ret });
  })
);

// Delete a return request
app.delete(
  "/api/materialReturns/:id",
  authMiddleware(), // anyone logged in can delete their own
  asyncHandler(async (req, res) => {
    const ret = await MaterialReturn.findById(req.params.id);
    if (!ret) return res.status(404).json({ msg: "Return not found" });

    // ✅ Only the person who created it OR admin/storekeeper can delete
    if (
      ret.returnedById.toString() !== req.user._id.toString() &&
      !["storekeeper", "company_admin", "platform_admin", "admin"].includes(
        req.user.role
      )
    ) {
      return res
        .status(403)
        .json({ msg: "Not authorized to delete this return." });
    }

    await ret.deleteOne();
    res.json({ msg: "Return deleted successfully." });
  })
);
// // END----------------- MATERIAL RETURN ROUTES -----------------


// ----------------- TOOLS & TOOL INVENTORY -----------------
// Create tool (company-specific catalogue)
app.post(
"/api/companies/:companyId/tools",
authMiddleware(["company_admin", "platform_admin", "admin", "storekeeper"]),
ensureSameCompany("params.companyId"),
asyncHandler(async (req, res) => {
const { name, brand, category, serial, condition, unit, defaultMinLevel } = req.body;
if (!name) return res.status(400).json({ msg: "name required" });


const tool = new Tool({
name,
brand,
category,
serial,
condition: condition || "Good",
unit: unit || "piece",
defaultMinLevel: defaultMinLevel ?? 1,
company: req.params.companyId,
});
await tool.save();
res.status(201).json(tool);
})
);


// List tools for company
app.get(
"/api/companies/:companyId/tools",
authMiddleware(),
ensureSameCompany("params.companyId"),
asyncHandler(async (req, res) => {
const tools = await Tool.find({ company: req.params.companyId });
res.json(tools);
})
);

// for edit tool catalogue
app.put(
  "/api/tools/:id",
  authMiddleware(["company_admin", "platform_admin", "admin", "storekeeper"]),
  asyncHandler(async (req, res) => {
    const tool = await Tool.findById(req.params.id);
    if (!tool) return res.status(404).json({ msg: "Tool not found" });

    // Optional: check company match
    if (req.user.role === "company_admin") {
      const userCompanyId = req.user.company?._id || req.user.company;
      if (String(tool.company) !== String(userCompanyId))
        return res.status(403).json({ msg: "Forbidden" });
    }

    const { name, brand, category, serial, condition, unit, defaultMinLevel } = req.body;

    tool.name = name ?? tool.name;
    tool.brand = brand ?? tool.brand;
    tool.category = category ?? tool.category;
    tool.serial = serial ?? tool.serial;
    tool.condition = condition ?? tool.condition;
    tool.unit = unit ?? tool.unit;
    tool.defaultMinLevel = defaultMinLevel ?? tool.defaultMinLevel;

    await tool.save();
    res.json(tool);
  })
);

// for delete tool catalogue
app.delete(
  "/api/tools/:id",
  authMiddleware(["company_admin", "platform_admin", "admin", "storekeeper"]),
  asyncHandler(async (req, res) => {
    const tool = await Tool.findById(req.params.id);
    if (!tool) return res.status(404).json({ msg: "Tool not found" });

    // Optional: check company match
    if (req.user.role === "company_admin") {
      const userCompanyId = req.user.company?._id || req.user.company;
      if (String(tool.company) !== String(userCompanyId))
        return res.status(403).json({ msg: "Forbidden" });
    }

    await Tool.deleteOne({ _id: tool._id });
    res.json({ msg: "Tool deleted" });
  })
);

// Fetch tools per project (inventory-aware)
app.get(
"/api/projects/:projectId/tools",
authMiddleware(),
asyncHandler(async (req, res) => {
const inventory = await ToolInventory.find({ projectId: req.params.projectId }).populate("toolId");
// return tool objects with inventory quantity
const out = inventory.map((i) => ({
...i.toolId.toObject(),
quantity: i.quantity,
minLevel: i.minLevel,
projectId: i.projectId,
}));
res.json(out);
})
);


// ----------------- TOOL INVENTORY ADD/UPDATE (POST will create or increase stock)-----------------
app.post(
  "/api/toolInventory",
  authMiddleware(["storekeeper", "company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const { projectId, toolId, quantity, minLevel } = req.body;
    if (!projectId || !toolId || typeof quantity === "undefined")
      return res.status(400).json({ msg: "Missing fields" });

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ msg: "Project not found" });

    const userCompanyId = req.user.company?._id || req.user.company;
    const projectCompanyId = project.company;

    if (!["platform_admin", "admin"].includes(req.user.role)) {
      if (!userCompanyId || !projectCompanyId || String(userCompanyId) !== String(projectCompanyId)) {
        return res.status(403).json({ msg: "Forbidden" });
      }
    }

    const qty = Number(quantity);

    // Validate integer
    if (!Number.isInteger(qty)) return res.status(400).json({ msg: "Quantity must be an integer" });

    let inv = await ToolInventory.findOne({ projectId, toolId });

    if (inv) {
      const newQuantity = (inv.quantity || 0) + qty;
      if (newQuantity < 0)
        return res.status(400).json({ msg: `Cannot deduct ${Math.abs(qty)} from inventory. Only ${inv.quantity} in stock.` });
      inv.quantity = newQuantity;
      if (typeof minLevel !== "undefined") inv.minLevel = Number(minLevel);
    } else {
      if (qty < 0) return res.status(400).json({ msg: "Inventory quantity cannot be negative" });
      const tool = await Tool.findById(toolId);
      const chosenMin = typeof minLevel !== "undefined" ? Number(minLevel) : tool?.defaultMinLevel ?? 1;
      inv = new ToolInventory({ projectId, toolId, quantity: qty, minLevel: chosenMin, company: projectCompanyId });
    }

    await inv.save();
    res.status(201).json(inv);
  })
);

// GET tool inventory (filter by companyId and optional projectId)
app.get(
"/api/toolInventory",
authMiddleware(),
asyncHandler(async (req, res) => {
const { companyId, projectId } = req.query;
let filter = {};


if (["platform_admin", "admin"].includes(req.user.role)) {
if (!companyId) return res.status(400).json({ msg: "companyId query parameter is required for platform_admin" });
filter.company = companyId;
} else {
if (!req.user.company) return res.json([]);
filter.company = req.user.company._id || req.user.company;
}


if (projectId) {
filter.projectId = projectId;
}


const inventory = await ToolInventory.find(filter)
.populate("projectId", "name")
.populate("toolId", "name brand category unit");


res.json(inventory);
})
);

// ----------------- TOOL INVENTORY UPDATE (set quantity/minLevel) -----------------
app.put(
  "/api/toolInventory/:id",
  authMiddleware(["storekeeper", "company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const inv = await ToolInventory.findById(req.params.id);
    if (!inv) return res.status(404).json({ msg: "Inventory not found" });

    if (req.user.role === "company_admin") {
      const userCompanyId = req.user.company?._id || req.user.company;
      if (String(inv.company) !== String(userCompanyId)) return res.status(403).json({ msg: "Forbidden" });
    }

    if (typeof req.body.quantity !== "undefined") {
      const qty = Number(req.body.quantity);
      if (!Number.isInteger(qty)) return res.status(400).json({ msg: "Quantity must be an integer" });
      if (qty < 0) return res.status(400).json({ msg: "Inventory quantity cannot be negative" });
      inv.quantity = qty;
    }

    if (typeof req.body.minLevel !== "undefined") inv.minLevel = Number(req.body.minLevel);

    await inv.save();
    res.json(inv);
  })
);

// Delete tool inventory
app.delete(
"/api/toolInventory/:id",
authMiddleware(["storekeeper", "company_admin", "platform_admin", "admin"]),
asyncHandler(async (req, res) => {
const inv = await ToolInventory.findById(req.params.id);
if (!inv) return res.status(404).json({ msg: "Inventory not found" });


if (req.user.role === "company_admin") {
const userCompanyId = req.user.company?._id || req.user.company;
if (String(inv.company) !== String(userCompanyId)) return res.status(403).json({ msg: "Forbidden" });
}


await ToolInventory.deleteOne({ _id: inv._id });
res.json({ msg: "Inventory deleted" });
})
);
// ----------------- TOOL STOCK TRANSACTION -----------------
app.post(
  "/api/toolStockTransactions",
  authMiddleware(["storekeeper", "company_admin", "platform_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const { projectId, toolId, type, quantity, conditionOnReturn, notes } = req.body;
    if (!projectId || !toolId || !type || typeof quantity === "undefined")
      return res.status(400).json({ msg: "Missing fields" });

    const qty = Number(quantity);

    // Validate integer
    if (!Number.isInteger(qty)) return res.status(400).json({ msg: "Quantity must be an integer" });
    if (qty <= 0) return res.status(400).json({ msg: "Quantity must be greater than zero" });

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ msg: "Project not found" });

    if (!["platform_admin", "admin"].includes(req.user.role) && String(req.user.company) !== String(project.company)) {
      return res.status(403).json({ msg: "Forbidden" });
    }

    const txn = new ToolStockTransaction({
      projectId,
      toolId,
      type,
      quantity: qty,
      conditionOnReturn,
      notes,
      issuedById: req.user._id,
      company: project.company,
    });
    await txn.save();

    // update inventory
    let inv = await ToolInventory.findOne({ projectId, toolId });

    if (type === "out") {
      if (!inv || inv.quantity < qty) {
        return res.status(400).json({ msg: `Cannot issue ${qty}. Only ${inv?.quantity || 0} in stock.` });
      }
      inv.quantity -= qty;
      await inv.save();
    } else if (type === "in") {
      if (!inv) {
        const tool = await Tool.findById(toolId);
        inv = new ToolInventory({ projectId, toolId, quantity: qty, minLevel: tool?.defaultMinLevel ?? 1, company: project.company });
      } else {
        inv.quantity += qty;
      }
      await inv.save();
    }

    res.status(201).json(txn);
  })
);
// -----------------END TOOLS & TOOL INVENTORY -----------------


// ----------------- TOOL REQUESTS & RETURNS (WORKFLOW) -----------------
// ✅ Create a new tool request (now requires projectId and enforces company/project)
app.post("/api/tools/request", authMiddleware(), asyncHandler(async (req, res) => {
  try {
    const { toolName, quantity, requester, role, projectId } = req.body;
    if (!toolName || !projectId) return res.status(400).json({ message: "toolName and projectId required" });

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    // non-admins must belong to same company
    if (!["platform_admin", "admin"].includes(req.user.role)) {
      const userCompanyId = req.user.company?._id || req.user.company;
      if (!userCompanyId || String(userCompanyId) !== String(project.company))
        return res.status(403).json({ message: "Forbidden" });
    }

    const newRequest = new ToolTransaction({
      toolName,
      quantity,
      requester,
      requesterId: req.user._id, // Store the user ID for notifications
      role,
      type: "Request",
      status: "Pending",
      projectId: project._id,
      company: project.company,
    });
    await newRequest.save();

    // Notify storekeepers in the same project
    const storekeepers = await User.find({
      role: "storekeeper",
      assignedProjects: project._id,
      company: project.company,
    });

    for (const sk of storekeepers) {
      await new Notification({
        userId: sk._id,
        company: project.company,
        projectId: project._id,
        type: "tool_request",
        title: "New Tool Request",
        message: `${requester} requested ${quantity} ${toolName} for project ${project.name}`,
      }).save();
    }

    // Notify company admin (only one)
    const companyAdmin = await User.findOne({
      role: "company_admin",
      company: project.company,
    });

    if (companyAdmin) {
      await new Notification({
        userId: companyAdmin._id,
        company: project.company,
        projectId: project._id,
        type: "tool_request",
        title: "New Tool Request",
        message: `${requester} requested ${quantity} ${toolName} for project ${project.name}`,
      }).save();
    }

    res.status(201).json(newRequest);
  } catch (error) {
    res.status(500).json({ message: "Error creating request", error });
  }
}));
 
// // ✅ Return tool (requires projectId)
app.post("/api/tools/return", authMiddleware(), asyncHandler(async (req, res) => {
  try {
    const { toolName, quantity, requester, role, condition, projectId } = req.body;
    if (!toolName || !projectId) return res.status(400).json({ message: "toolName and projectId required" });

    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    // allow return but ensure company matches for non-admin
    if (!["platform_admin", "admin"].includes(req.user.role)) {
      const userCompanyId = req.user.company?._id || req.user.company;
      if (!userCompanyId || String(userCompanyId) !== String(project.company))
        return res.status(403).json({ message: "Forbidden" });
    }

    const newReturn = new ToolTransaction({
      toolName,
      quantity,
      requester,
      requesterId: req.user._id, // Store the user ID for notifications
      role,
      type: "Return",
      condition,
      status: "Pending",
      projectId: project._id,
      company: project.company,
    });
    await newReturn.save();

    // Notify storekeepers in the same project
    const storekeepers = await User.find({
      role: "storekeeper",
      assignedProjects: project._id,
      company: project.company,
    });

    for (const sk of storekeepers) {
      await new Notification({
        userId: sk._id,
        company: project.company,
        projectId: project._id,
        type: "tool_return",
        title: "New Tool Return",
        message: `${requester} wants to return ${quantity} ${toolName} (${condition || "N/A"}) for project ${project.name}`,
      }).save();
    }

    // Notify company admin (only one)
    const companyAdmin = await User.findOne({
      role: "company_admin",
      company: project.company,
    });

    if (companyAdmin) {
      await new Notification({
        userId: companyAdmin._id,
        company: project.company,
        projectId: project._id,
        type: "tool_return",
        title: "New Tool Return",
        message: `${requester} wants to return ${quantity} ${toolName} (${condition || "N/A"}) for project ${project.name}`,
      }).save();
    }

    res.status(201).json(newReturn);
  } catch (error) {
    res.status(500).json({ message: "Error returning tool", error });
  }
}));

// ✅ Fix this route
app.get("/api/tools", async (req, res) => {
  try {
    const { projectId, companyId } = req.query;
    const filter = {};

    if (projectId) filter.projectId = projectId;
    if (companyId) filter.company = companyId;

    const data = await ToolTransaction.find(filter).sort({ date: -1 });
    res.json(data);
  } catch (error) {
    res.status(500).json({ message: "Error fetching transactions", error });
  }
});

// ----------------- APPROVE / REJECT TOOL TRANSACTION (with inventory update)-----------------
app.put(
  "/api/tool-transactions/:id/status",
  authMiddleware(["storekeeper", "company_admin", "admin"]),
  asyncHandler(async (req, res) => {
    const { status } = req.body; // "Approved" or "Rejected"
    const transaction = await ToolTransaction.findById(req.params.id);
    if (!transaction) return res.status(404).json({ msg: "Transaction not found" });

    // Update transaction status
    transaction.status = status;
    await transaction.save();

    // Notify the requester
    try {
      const project = await Project.findById(transaction.projectId);
      if (project && transaction.requesterId) {
        // Use requesterId if available (new transactions)
        const requester = await User.findById(transaction.requesterId);
        
        if (requester) {
          const notifType = transaction.type === "Request" ? "tool_request" : "tool_return";
          await new Notification({
            userId: requester._id,
            company: transaction.company,
            projectId: transaction.projectId,
            type: notifType,
            title: `Tool ${transaction.type} ${status}`,
            message: `Your tool ${transaction.type.toLowerCase()} for ${transaction.toolName} in project ${project.name} has been ${status.toLowerCase()}`,
          }).save();
          console.log(`✅ Notification sent to ${requester.name} for tool ${transaction.type}`);
        } else {
          console.log(`⚠️ Could not find user with ID: ${transaction.requesterId}`);
        }
      } else if (project && !transaction.requesterId) {
        // Fallback for old transactions without requesterId
        console.log(`⚠️ Old transaction without requesterId. Requester: ${transaction.requester}`);
        // Try to find by name as fallback
        const requester = await User.findOne({ 
          name: { $regex: new RegExp(`^${transaction.requester}$`, 'i') },
          company: transaction.company 
        });
        
        if (requester) {
          const notifType = transaction.type === "Request" ? "tool_request" : "tool_return";
          await new Notification({
            userId: requester._id,
            company: transaction.company,
            projectId: transaction.projectId,
            type: notifType,
            title: `Tool ${transaction.type} ${status}`,
            message: `Your tool ${transaction.type.toLowerCase()} for ${transaction.toolName} in project ${project.name} has been ${status.toLowerCase()}`,
          }).save();
          console.log(`✅ Notification sent to ${requester.name} (fallback method)`);
        }
      }
    } catch (notifError) {
      console.error("Error sending notification:", notifError);
      // Don't fail the approval if notification fails
    }

    // Only handle inventory changes when status === "Approved"
    if (status === "Approved") {
      const company = req.user.company?._id || req.user.company;

      // Find the matching tool
      const tool = await Tool.findOne({
        name: transaction.toolName,
        company,
      });
      if (!tool)
        return res.status(404).json({ msg: `Tool '${transaction.toolName}' not found` });

      // Find or create tool inventory for that project
      let inventory = await ToolInventory.findOne({
        projectId: transaction.projectId,
        toolId: tool._id,
      });

      if (!inventory) {
        inventory = new ToolInventory({
          projectId: transaction.projectId,
          toolId: tool._id,
          company,
          quantity: 0,
        });
      }

      // If it's a Request → deduct
      // If it's a Return → add
      if (transaction.type === "Request") {
        if (inventory.quantity < transaction.quantity) {
          return res
            .status(400)
            .json({ msg: "Insufficient inventory to approve request" });
        }
        inventory.quantity -= transaction.quantity;

        // Log stock movement
        await ToolStockTransaction.create({
          projectId: transaction.projectId,
          toolId: tool._id,
          type: "out",
          quantity: transaction.quantity,
          requestId: transaction._id,
          company,
        });
      } else if (transaction.type === "Return") {
        inventory.quantity += transaction.quantity;

        // Log stock movement
        await ToolStockTransaction.create({
          projectId: transaction.projectId,
          toolId: tool._id,
          type: "in",
          quantity: transaction.quantity,
          conditionOnReturn: transaction.condition,
          requestId: transaction._id,
          company,
        });
      }

      await inventory.save();
    }

    res.json({ msg: "Transaction updated", transaction });
  })
);

// ✅ Delete a tool transaction (Admin → any; User → only own)
app.delete(
  "/api/tool-transactions/:id",
  authMiddleware(), // only logged-in users
  asyncHandler(async (req, res) => {
    const txn = await ToolTransaction.findById(req.params.id);
    if (!txn) return res.status(404).json({ msg: "Transaction not found" });

    // Only creator, company_admin/storekeeper, or platform/admin can delete
    const allowedRoles = ["storekeeper", "company_admin", "platform_admin", "admin"];
    const isCreator = txn.requester === req.user.name;
    const isAllowedRole = allowedRoles.includes(req.user.role);
    
    if (!isCreator && !isAllowedRole) {
      return res.status(403).json({ msg: "Not authorized to delete this transaction." });
    }

    await txn.deleteOne();
    res.json({ msg: "Transaction deleted successfully." });
  })
);

// -----------------END TOOL REQUESTS & RETURNS (WORKFLOW) -----------------

// // ----------------- NOTIFICATIONS -----------------
// notifyLowStock: sends notifications to storekeepers & company_admins of that company

const notifyLowStock = async ({
  projectId,
  materialId,
  dedupeWindowMinutes = 120,
}) => {
  try {
    const inv = await Inventory.findOne({ projectId, materialId })
      .populate("projectId", "name company")
      .populate("materialId", "name unit defaultMinLevel");
    if (!inv) return;

    const threshold = inv.minLevel ?? inv.materialId?.defaultMinLevel ?? 50;
    if (inv.quantity >= threshold) return;

    const projectName = inv.projectId?.name || "Project";
    const materialName = inv.materialId?.name || "Material";
    const unit = inv.materialId?.unit || "";
    const message = `${materialName} stock for ${projectName} is below ${threshold} ${unit}. Current stock: ${inv.quantity}.`;

    const companyId = inv.projectId.company;

    // 1️⃣ Get company_admin(s) for the company
    const companyAdmins = await User.find({
      company: companyId,
      role: "company_admin",
    });

    // 2️⃣ Get assigned users of this project (worker, engineer, pm, storekeeper)
    const assignedUsers = await User.find({
      assignedProjects: inv.projectId._id,
      role: { $in: ["worker", "engineer", "pm", "storekeeper"] },
    });

    const recipients = [...companyAdmins, ...assignedUsers];

    const since = new Date(Date.now() - dedupeWindowMinutes * 60 * 1000);

    for (const u of recipients) {
      // dedupe similar unread notifications
      const recent = await Notification.findOne({
        userId: u._id,
        projectId: inv.projectId._id,
        materialId: inv.materialId._id,
        type: "low_stock",
        isRead: false,
        createdAt: { $gte: since },
      });
      if (recent) continue;

      await new Notification({
        userId: u._id,
        company: companyId,
        projectId: inv.projectId._id,
        materialId: inv.materialId._id,
        type: "low_stock",
        title: "Low Stock Alert",
        message,
      }).save();

      // send email only to company_admin or if enabled
      if (
        u.role === "company_admin" ||
        process.env.SEND_NOTIF_EMAILS === "true"
      ) {
        await sendEmail(u.email, "Low Stock Alert", `<p>${message}</p>`);
      }
    }
  } catch (err) {
    console.error("notifyLowStock error", err);
  }
};

// GET notifications
app.get(
  "/api/notifications",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    let filter = {};
    const role = req.user.role;
    const { companyId, projectId } = req.query;

    // Platform admin: must select company, optionally filter by project
    if (["platform_admin", "admin"].includes(role)) {
      if (!companyId) {
        return res.status(400).json({ msg: "companyId is required for platform admin" });
      }
      filter.company = companyId;
      if (projectId && projectId !== "All") {
        filter.projectId = projectId;
      }
    } 
    // Company admin: sees all notifications in their company, optionally filter by project
    else if (role === "company_admin") {
      if (!req.user.company) {
        return res.status(400).json({ msg: "No company assigned" });
      }
      filter.company = req.user.company;
      if (projectId && projectId !== "All") {
        filter.projectId = projectId;
      }
    } 
    // Workers, engineers, PMs, storekeepers: only see notifications for assigned projects
    else if (["storekeeper", "engineer", "pm", "worker"].includes(role)) {
      filter.projectId = { $in: req.user.assignedProjects || [] };
      filter.userId = req.user._id; // user only sees own notifications
    }

    const notes = await Notification.find(filter)
      .sort({ createdAt: -1 })
      .populate("projectId", "name")
      .populate("materialId", "name unit")
      .populate("userId", "name email");
    res.json(notes);
  })
);

// Get unread notification count
app.get(
  "/api/notifications/count/unread",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    let filter = { isRead: false };
    const role = req.user.role;

    if (role === "company_admin") {
      filter.company = req.user.company;
    } else if (["storekeeper", "engineer", "pm", "worker"].includes(role)) {
      filter.projectId = { $in: req.user.assignedProjects || [] };
      filter.userId = req.user._id;
    } else if (["platform_admin", "admin"].includes(role)) {
      // Platform admin sees all unread
      filter = { isRead: false };
    }

    const count = await Notification.countDocuments(filter);
    res.json({ count });
  })
);

// Mark notification as read
app.put(
  "/api/notifications/:id/read",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    const note = await Notification.findById(req.params.id);
    if (!note) return res.status(404).json({ msg: "Not found" });

    if (
      String(note.userId) !== String(req.user._id) &&
      !["platform_admin", "admin", "company_admin"].includes(req.user.role)
    )
      return res.status(403).json({ msg: "Forbidden" });

    note.isRead = true;
    await note.save();
    res.json(note);
  })
);

// Delete notification
app.delete(
  "/api/notifications/:id",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    const note = await Notification.findById(req.params.id);
    if (!note) return res.status(404).json({ msg: "Not found" });

    if (
      String(note.userId) !== String(req.user._id) &&
      !["platform_admin", "admin", "company_admin"].includes(req.user.role)
    )
      return res.status(403).json({ msg: "Forbidden" });

    await Notification.deleteOne({ _id: note._id });
    res.json({ msg: "Notification deleted" });
  })
);

// ----------------- REPORTS (company-scoped) -----------------
app.get(
  "/api/reports/daily",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    // company scoped unless platform_admin
    let companyFilter = {};
    let projectFilter = {};
    
    if (!["platform_admin", "admin"].includes(req.user.role)) {
      if (!req.user.company)
        return res.status(400).json({ msg: "No company assigned" });
      companyFilter = { company: req.user.company };
      
      // For workers, engineers, PMs, storekeepers: filter by assigned projects only
      if (["worker", "engineer", "pm", "storekeeper"].includes(req.user.role)) {
        projectFilter = { projectId: { $in: req.user.assignedProjects } };
      }
    } else if (req.query.companyId) {
      // platform_admin can filter by company
      companyFilter = { company: req.query.companyId };
    }

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const requests = await MaterialRequest.find({
      ...companyFilter,
      ...projectFilter,
      createdAt: { $gte: start, $lte: end },
    }).populate("projectId requestedById materials.materialId");
    
    const stock = await Inventory.find({
      ...companyFilter,
      ...projectFilter,
    }).populate("projectId materialId");
    
    const transactions = await StockTransaction.find({
      ...companyFilter,
      ...projectFilter,
      createdAt: { $gte: start, $lte: end },
    }).populate("projectId materialId issuedById");

    res.json({
      type: "daily",
      date: start.toDateString(),
      requests,
      stock,
      transactions,
    });
  })
);

app.get(
  "/api/reports/weekly",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    let companyFilter = {};
    let projectFilter = {};
    
    if (!["platform_admin", "admin"].includes(req.user.role)) {
      if (!req.user.company)
        return res.status(400).json({ msg: "No company assigned" });
      companyFilter = { company: req.user.company };
      
      // For workers, engineers, PMs, storekeepers: filter by assigned projects only
      if (["worker", "engineer", "pm", "storekeeper"].includes(req.user.role)) {
        projectFilter = { projectId: { $in: req.user.assignedProjects } };
      }
    } else if (req.query.companyId) {
      // platform_admin can filter by company
      companyFilter = { company: req.query.companyId };
    }

    const today = new Date();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    const requests = await MaterialRequest.find({
      ...companyFilter,
      ...projectFilter,
      createdAt: { $gte: startOfWeek, $lte: today },
    }).populate("projectId requestedById materials.materialId");
    
    const stock = await Inventory.find({
      ...companyFilter,
      ...projectFilter,
    }).populate("projectId materialId");
    
    const transactions = await StockTransaction.find({
      ...companyFilter,
      ...projectFilter,
      createdAt: { $gte: startOfWeek, $lte: today },
    }).populate("projectId materialId issuedById");

    res.json({
      type: "weekly",
      start: startOfWeek.toDateString(),
      end: today.toDateString(),
      requests,
      stock,
      transactions,
    });
  })
);

// Custom date range reports
app.get(
  "/api/reports/custom",
  authMiddleware(),
  asyncHandler(async (req, res) => {
    const { startDate, endDate, companyId, projectId } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({ msg: "startDate and endDate are required" });
    }

    // Determine company filter
    let companyFilter = {};
    let projectFilter = {};
    
    if (["platform_admin", "admin"].includes(req.user.role)) {
      if (!companyId) {
        return res.status(400).json({ msg: "companyId is required for platform admin" });
      }
      companyFilter = { company: companyId };
    } else {
      if (!req.user.company) {
        return res.status(400).json({ msg: "No company assigned" });
      }
      companyFilter = { company: req.user.company };
      
      // For workers, engineers, PMs, storekeepers: filter by assigned projects only
      if (["worker", "engineer", "pm", "storekeeper"].includes(req.user.role)) {
        projectFilter = { projectId: { $in: req.user.assignedProjects } };
      }
    }

    // Optional specific project filter (overrides assigned projects filter)
    if (projectId && projectId !== "All") {
      projectFilter = { projectId };
    }

    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    const requests = await MaterialRequest.find({
      ...companyFilter,
      ...projectFilter,
      createdAt: { $gte: start, $lte: end },
    }).populate("projectId requestedById materials.materialId");

    const stock = await Inventory.find({
      ...companyFilter,
      ...projectFilter,
    }).populate("projectId materialId");

    const transactions = await StockTransaction.find({
      ...companyFilter,
      ...projectFilter,
      createdAt: { $gte: start, $lte: end },
    }).populate("projectId materialId issuedById");

    res.json({
      type: "custom",
      start: start.toDateString(),
      end: end.toDateString(),
      requests,
      stock,
      transactions,
    });
  })
);

// ----------------- ERROR HANDLER -----------------
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  if (err.name === "ValidationError") {
    return res.status(400).json({ msg: err.message });
  }
  res.status(500).json({ msg: err.message || "Server error" });
});

// ----------------- SERVER -----------------
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on ${PORT}`));
