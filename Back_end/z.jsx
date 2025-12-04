

// Any shared components you want updated: Header.jsx, Footer.jsx, Sidebar.jsx (you already gave Sidebar.jsx, but if Header or Footer need updates for the new flow, I need those too).
// a full app.js for your construction management platform with:
// ✅ Multi-company / tenant support.
// ✅ Company profile completion (after Company Admin gets access).
// ✅ Per-project role assignments (Worker, Engineer, PM, Storekeeper).
// ✅ Request routing logic inside each project.
// ✅ Role-based access middleware.
// ✅ Company isolation (no cross-company access).
// Platform Owner (You):
// You can create companies (tenants).
// Each company has its own Admin.
// Company Admin:
// After getting access, they must fill company profile (e.g., name, address, etc.).
// They can register users (Worker, Engineer, PM, Storekeeper).
// Users are always tied to a project inside the company.
// Each project has its own team structure (Worker(s), Engineer(s), PM, Storekeeper).
// Requests Workflow:
// Requests from Workers → go to assigned Engineer (inside the same project).
// Requests from PM/Storekeeper → flow within that project’s team.
// Isolation:
// Each company only sees their own projects, users, and requests.

// 3. New JSX Files

// Here’s the new JSX files you need to create:

// pages/CompaniesPage.jsx → For platform admin to create/manage companies.

// pages/CompanyProfileForm.jsx → For company admins to update company info.

// pages/UsersPage.jsx → For company admins to register/manage users by role.

// pages/ProjectTeamPage.jsx → Assign users to projects (Workers, Engineer, PM, Storekeeper).

// Each of these will also need a .module.css file:

// CompaniesPage.module.css

// CompanyProfileForm.module.css

// UsersPage.module.css

// ProjectTeamPage.module.css

Step 1: Review backend endpoints

From your app.js, the main endpoints your frontend will consume are:

Authentication

POST /api/auth/register → create users (platform_admin or company_admin).

POST /api/auth/login → login to get JWT.

Company

POST /api/companies → platform_admin creates a company.

PUT /api/companies/:id → company_admin updates company profile.

GET /api/companies → list all companies (platform_admin only).

GET /api/companies/me → get current user's company.

User Management

POST /api/companies/:companyId/users → company_admin adds users.

GET /api/companies/:companyId/users → list company users.

PUT /api/users/:id → update user (role/name/password/projects).

Projects

POST /api/projects → create project.

POST /api/projects/:id/add-user → add user to project.

GET /api/projects → list projects (company-specific).

Materials & Inventory

POST /api/companies/:companyId/materials → add materials.

GET /api/companies/:companyId/materials → list materials.

POST /api/inventory → add/update inventory.

GET /api/inventory → list inventory.

Material Requests

POST /api/materialRequests → create material request.

GET /api/materialRequests → list material requests.

POST /api/materialRequests/:id/approve → approve/reject request.

Notifications

GET /api/notifications → get notifications.

PUT /api/notifications/:id/read → mark as read.

Reports

GET /api/reports/daily

GET /api/reports/weekly

Step 2: Decide frontend flow

Your frontend should have separate sections for:

Platform Admin

Create companies.

View all companies.

View all users (optional).

View all projects and requests across companies.

Company Admin

Fill/update company profile.

Add users (roles: pm, engineer, worker, storekeeper).

Create projects.

Assign users to projects.

Manage materials & inventory.

Project Users (Worker, PM, Engineer, Storekeeper)

View assigned projects.

Submit material requests.

Approve/reject requests (according to workflow).

View inventory.

Notifications & Reports

All roles get notifications relevant to their company/project.

Reports (daily/weekly) for company_admin or platform_admin.

Step 3: Frontend JWT setup

Store JWT in localStorage or sessionStorage.

Add Authorization: Bearer <token> header in all API requests.

On page load, decode token to know role & company.

Step 4: Implement company profile completion

After company_admin logs in:

Check GET /api/companies/me.

If fields like name or address are missing → redirect to a Company Profile Form.

Submit to PUT /api/companies/:id.

Step 5: Multi-company isolation

In your API calls, always pass the companyId from token or context.

The backend will reject any cross-company operations.

E.g., when company_admin adds a user, ensure the companyId is the same as logged-in admin.

Step 6: Role-based frontend rendering

Use role from token/context to:

Show/hide sidebar links.

Restrict form actions.

Route guards (<PrivateRoute> or similar).

Step 7: Material Request workflow

Worker creates request → POST /api/materialRequests.

Engineer/PM/Storekeeper approves → POST /api/materialRequests/:id/approve.

Update UI based on status (pending_engineer, pending_pm, pending_storekeeper, approved, rejected).

Step 8: Notifications

Poll /api/notifications or use WebSocket (future improvement).

Mark read with PUT /api/notifications/:id/read.

Step 9: Reports

Show daily/weekly reports based on /api/reports/daily and /api/reports/weekly.

Platform_admin can see all; company_admin sees only their company.

Platform Admin vs Company Admin Flow
1️⃣ Dashboard

Purpose: Overview of platform/company metrics.

Platform Admin:

View stats for all companies (total companies, users, projects, materials, requests).

Quick access to notifications and reports across platform.

Company Admin:

View stats for their company only (users, projects, materials, requests).

Quick access to company-specific notifications and reports.

2️⃣ 🏢 Companies Page

Purpose: Manage all companies on platform.

Platform Admin:

View, add, edit, delete companies.

Search/filter companies.

Assign company admins.

Company Admin:

Usually cannot access this page (only platform-level access).

3️⃣ 📝 Company Profile Page

Purpose: Detailed view and management of a single company.

Platform Admin:

View and edit any company’s profile.

View linked users, projects, and teams.

Upload documents for any company.

Company Admin:

View and edit their own company only.

Manage users and projects linked to their company.

Upload legal/business documents.

4️⃣ 👥 Users Page

Purpose: Manage users across platform/company.

Platform Admin:

View all users on the platform.

Add/edit/delete any user.

Assign roles (company admin, worker, project manager, etc.).

Company Admin:

View users within their company only.

Add/edit/delete company users.

Assign roles (manager, worker, etc.).

5️⃣ 👷 Project Teams Page

Purpose: Manage teams for projects.

Platform Admin:

View all project teams across companies.

Create/edit/delete any team.

Assign team members from any company.

Company Admin:

View teams within their company only.

Create/edit/delete teams for their company projects.

Assign users to teams.

6️⃣ 🏗️ Projects Page

Purpose: Manage projects under companies.

Platform Admin:

View/add/edit/delete projects for any company.


Company Admin:

View/add/edit/delete projects under their company only.



7️⃣ 📦 Materials Page

Purpose: Manage materials/resources for projects.

Platform Admin:

View/add/edit/delete materials for all companies/projects.

Track inventory across platform.

Company Admin:

View/add/edit/delete materials for their company.

Track inventory and assign materials to projects.

8️⃣ 📥 Requests Page

Purpose: Track material or project requests.

Platform Admin:

View all requests platform-wide.

Approve/deny requests from any company.

Company Admin:

View requests from their company only.

Approve/deny requests within their company (if permitted).

9️⃣ 🔔 Notifications Page

Purpose: Manage alerts/notifications.

Platform Admin:

Send global notifications.

View platform-wide notifications.

Company Admin:

Send notifications to their company users.

View notifications relevant to their company only.

🔟 📊 Reports Page

Purpose: Analyze performance metrics.

Platform Admin:

Generate reports across all companies/projects/users/materials.

Download/export data.

Company Admin:

Generate reports for their company only.

Download/export company-specific data.

