// ../utils/auth.js

export const getUserRole = (user) => {
  return user?.role || null;
};

export const getUserCompanyId = (user) => {
  return user?.companyId || null;
};

export const getUserAssignedProjects = (user) => {
  return user?.assignedProjects || [];
};
