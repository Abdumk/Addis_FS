

import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './pages/Layout';
import PublicLayout from './pages/PublicLayout';
import PrivateRoute from './pages/PrivateRoute';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import Dashboard from './pages/Dashboard';
import ProjectsPage from './pages/ProjectsPage';
import MaterialsPage from './pages/MaterialsPage';
import RequestsPage from './pages/RequestsPage';
import NotificationsPage from './pages/NotificationsPage';
import ReportsPage from './pages/ReportsPage';
import CompaniesPage from './pages/CompaniesPage';
import CompanyProfileForm from './pages/CompanyProfileForm';
import UsersPage from './pages/UsersPage';
import TermsOfService from './pages/TermsOfService';
import PrivacyPolicy from './pages/PrivacyPolicy';
import ReturnsPage from './pages/ReturnsPage';
import ToolsPage from './pages/ToolsPage';
import ToolRequestReturnPage from "./pages/ToolRequestReturnPage";
function App() {
  return (
    <Router>
      <Routes>
        {/* Public */}
        <Route element={<PublicLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/terms-of-service" element={<TermsOfService />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        </Route>

        {/* Protected */}
        <Route element={<Layout />}>
          

<Route
  path="/returns"
  element={
    <PrivateRoute
      allowedRoles={[
        "worker",
        "engineer",
        "pm",
        "storekeeper",
        "admin",
        "company_admin",
      ]}
    >
      <ReturnsPage />
    </PrivateRoute>
  }
/>

<Route
  path="/tools"
  element={
    <PrivateRoute
      allowedRoles={[
        "worker",
        "engineer",
        "pm",
        "storekeeper",
        "admin",
        "company_admin",
      ]}
    >
      <ToolsPage />
    </PrivateRoute>
  }
/> 
<Route
  path="/tool-management"
  element={
    <PrivateRoute
      allowedRoles={[
        "worker",
        "engineer",
        "pm",
        "storekeeper",
        "admin",
        "company_admin",
      ]}
    >
      <ToolRequestReturnPage />
    </PrivateRoute>
  }
/>

          <Route path="/materials" element={<PrivateRoute allowedRoles={['admin','storekeeper','company_admin']}><MaterialsPage /></PrivateRoute>} />
          <Route path="/requests" element={<PrivateRoute allowedRoles={['worker','engineer','pm','storekeeper','admin','company_admin']}><RequestsPage /></PrivateRoute>} />
          <Route path="/notifications" element={<PrivateRoute allowedRoles={['worker','engineer','pm','storekeeper','admin','company_admin']}><NotificationsPage /></PrivateRoute>} />
          <Route path="/reports" element={<PrivateRoute allowedRoles={['worker','engineer','pm','storekeeper','admin','company_admin']}><ReportsPage /></PrivateRoute>} />

        
          <Route path="/dashboard"
  element={<PrivateRoute allowedRoles={['admin','platform_admin','company_admin']}><Dashboard /></PrivateRoute>}
/>

<Route path="/companies"
  element={<PrivateRoute allowedRoles={['admin','platform_admin']}><CompaniesPage /></PrivateRoute>}
/>

<Route path="/users"
  element={<PrivateRoute allowedRoles={['admin','platform_admin','company_admin']}><UsersPage /></PrivateRoute>}
/>


<Route path="/company-profile"
  element={<PrivateRoute allowedRoles={['admin','platform_admin','company_admin']}><CompanyProfileForm /></PrivateRoute>}
/>

<Route path="/projects"
  element={<PrivateRoute allowedRoles={['admin','company_admin','platform_admin']}><ProjectsPage /></PrivateRoute>}
/>

        </Route>
        {/* Default */}
        <Route path="/" element={<Navigate to="/login" />} />
        <Route path="*" element={<Navigate to="/login" />} />
      </Routes>
    </Router>
  );
}

export default App;

// import React from 'react';
// import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
// import LoginPage from './pages/LoginPage';
// import SignupPage from './pages/SignupPage';
// import Dashboard from './pages/Dashboard';
// import ProjectsPage from './pages/ProjectsPage';
// import MaterialsPage from './pages/MaterialsPage';
// import RequestsPage from './pages/RequestsPage';
// import NotificationsPage from './pages/NotificationsPage';
// import ReportsPage from './pages/ReportsPage';
// import Layout from './pages/Layout';
// import PublicLayout from './pages/PublicLayout';
// import PrivateRoute from './pages/PrivateRoute';
// import TermsOfService from "./pages/TermsOfService";
// import PrivacyPolicy from "./pages/PrivacyPolicy";

// function App() {
//   return (
//     <Router>
//       <Routes>
//         {/* Public Routes */}
//         <Route element={<PublicLayout />}>
//           <Route path="/login" element={<LoginPage />} />
//           <Route path="/signup" element={<SignupPage />} />
//            <Route path="/terms-of-service" element={<TermsOfService />} />
//           <Route path="/privacy-policy" element={<PrivacyPolicy />} />
//         </Route>

//         {/* Protected Routes inside Layout */}
//         <Route element={<Layout />}>
//           <Route
//             path="/dashboard"
//             element={
//               <PrivateRoute allowedRoles={['admin']}>
//                 <Dashboard />
//               </PrivateRoute>
//             }
//           />
//           <Route
//             path="/projects"
//             element={
//               <PrivateRoute allowedRoles={['admin']}>
//                 <ProjectsPage />
//               </PrivateRoute>
//             }
//           />
//           <Route
//             path="/materials"
//             element={
//               <PrivateRoute allowedRoles={['admin', 'storekeeper']}>
//                 <MaterialsPage />
//               </PrivateRoute>
//             }
//           />
//           <Route
//             path="/requests"
//             element={
//               <PrivateRoute allowedRoles={['worker', 'engineer', 'pm', 'storekeeper', 'admin']}>
//                 <RequestsPage />
//               </PrivateRoute>
//             }
//           />
//           <Route
//             path="/notifications"
//             element={
//               <PrivateRoute allowedRoles={['worker', 'engineer', 'pm', 'storekeeper', 'admin']}>
//                 <NotificationsPage />
//               </PrivateRoute>
//             }
//           />
//           <Route
//             path="/reports"
//             element={
//               <PrivateRoute allowedRoles={['worker', 'engineer', 'pm', 'storekeeper', 'admin']}>
//                 <ReportsPage />
//               </PrivateRoute>
//             }
//           />
//         </Route>

//         {/* Default route -> redirect to /login */}
//         <Route path="/" element={<Navigate to="/login" />} />
//         {/* Catch-all Redirect */}
//         <Route path="*" element={<Navigate to="/login" />} />
//       </Routes>
//     </Router>
//   );
// }

// export default App;

// import React from 'react';
// import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

// // Auth & Layout
// import LoginPage from './pages/LoginPage';
// import SignupPage from './pages/SignupPage';
// import Layout from './pages/Layout';
// import PublicLayout from './pages/PublicLayout';
// import PrivateRoute from './pages/PrivateRoute';

// // Existing Pages
// import Dashboard from './pages/Dashboard';
// import ProjectsPage from './pages/ProjectsPage';
// import MaterialsPage from './pages/MaterialsPage';
// import RequestsPage from './pages/RequestsPage';
// import NotificationsPage from './pages/NotificationsPage';
// import ReportsPage from './pages/ReportsPage';
// import TermsOfService from './pages/TermsOfService';
// import PrivacyPolicy from './pages/PrivacyPolicy';

// // 🆕 New Pages
// import CompaniesPage from './pages/CompaniesPage';          // Platform Admin only
// import CompanyProfileForm from './pages/CompanyProfileForm';// Company Admin only
// import UsersPage from './pages/UsersPage';                  // Company Admin only
// import ProjectTeamPage from './pages/ProjectTeamPage';      // Company Admin only

// function App() {
//   return (
//     <Router>
//       <Routes>
//         {/* Public Routes */}
//         <Route element={<PublicLayout />}>
//           <Route path="/login" element={<LoginPage />} />
//           <Route path="/signup" element={<SignupPage />} />
//           <Route path="/terms-of-service" element={<TermsOfService />} />
//           <Route path="/privacy-policy" element={<PrivacyPolicy />} />
//         </Route>

//         {/* Protected Routes inside Layout */}
//         <Route element={<Layout />}>
//           {/* 🌍 Platform Admin */}
//           <Route
//             path="/companies"
//             element={
//               <PrivateRoute allowedRoles={['platform-admin']}>
//                 <CompaniesPage />
//               </PrivateRoute>
//             }
//           />

//           {/* 🏢 Company Admin */}
//           <Route
//             path="/company-profile"
//             element={
//               <PrivateRoute allowedRoles={['company-admin']}>
//                 <CompanyProfileForm />
//               </PrivateRoute>
//             }
//           />
//           <Route
//             path="/users"
//             element={
//               <PrivateRoute allowedRoles={['company-admin']}>
//                 <UsersPage />
//               </PrivateRoute>
//             }
//           />
//           <Route
//             path="/project-team"
//             element={
//               <PrivateRoute allowedRoles={['company-admin']}>
//                 <ProjectTeamPage />
//               </PrivateRoute>
//             }
//           />
//           <Route
//             path="/dashboard"
//             element={
//               <PrivateRoute allowedRoles={['platform-admin', 'company-admin']}>
//                 <Dashboard />
//               </PrivateRoute>
//             }
//           />
//           <Route
//             path="/projects"
//             element={
//               <PrivateRoute allowedRoles={['company-admin']}>
//                 <ProjectsPage />
//               </PrivateRoute>
//             }
//           />
//           <Route
//             path="/materials"
//             element={
//               <PrivateRoute allowedRoles={['company-admin', 'storekeeper']}>
//                 <MaterialsPage />
//               </PrivateRoute>
//             }
//           />

//           {/* 👷 Company Users (and Admins also see these) */}
//           <Route
//             path="/requests"
//             element={
//               <PrivateRoute allowedRoles={['worker', 'engineer', 'pm', 'storekeeper', 'company-admin', 'platform-admin']}>
//                 <RequestsPage />
//               </PrivateRoute>
//             }
//           />
//           <Route
//             path="/notifications"
//             element={
//               <PrivateRoute allowedRoles={['worker', 'engineer', 'pm', 'storekeeper', 'company-admin', 'platform-admin']}>
//                 <NotificationsPage />
//               </PrivateRoute>
//             }
//           />
//           <Route
//             path="/reports"
//             element={
//               <PrivateRoute allowedRoles={['worker', 'engineer', 'pm', 'storekeeper', 'company-admin', 'platform-admin']}>
//                 <ReportsPage />
//               </PrivateRoute>
//             }
//           />
//         </Route>

//         {/* Default route -> redirect to /login */}
//         <Route path="/" element={<Navigate to="/login" />} />
//         {/* Catch-all Redirect */}
//         <Route path="*" element={<Navigate to="/login" />} />
//       </Routes>
//     </Router>
//   );
// }

// export default App;