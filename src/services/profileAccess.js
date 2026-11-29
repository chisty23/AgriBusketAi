function isAuthorizedProfile(profile, tokenRole) {
  if (!profile) return false;
  if (profile.status && String(profile.status).toLowerCase() !== 'active') return false;
  const expectedRole = ['operations', 'delivery'].includes(tokenRole) ? tokenRole : 'customer';
  const profileRole = String(profile.role || 'customer').toLowerCase();
  return profileRole === expectedRole;
}

module.exports = { isAuthorizedProfile };
