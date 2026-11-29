const { auth, db } = require('../src/firebase');

const [email, role] = process.argv.slice(2);
const allowedRoles = new Set(['customer', 'operations', 'delivery']);

async function setRole() {
  if (!email || !allowedRoles.has(role)) {
    throw new Error('Usage: npm run set-role -- <email> <customer|operations|delivery>');
  }

  const user = await auth.getUserByEmail(email);
  const profileRef = db.collection('users').doc(user.uid);
  const profile = await profileRef.get();
  if (!profile.exists) throw new Error('No Firestore profile exists for this Firebase Auth user.');

  await auth.setCustomUserClaims(user.uid, { ...user.customClaims, role });
  await profileRef.set({ role, updatedAt: new Date() }, { merge: true });
  await auth.revokeRefreshTokens(user.uid);
  console.log(`Assigned role "${role}" to Firebase Auth user ${user.uid}; existing sessions were revoked.`);
}

setRole().catch(error => {
  console.error('Role update failed:', error.message);
  process.exitCode = 1;
});
