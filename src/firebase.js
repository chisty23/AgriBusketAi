const { applicationDefault, getApps, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');

const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT;

if (!projectId) {
  throw new Error('FIREBASE_PROJECT_ID must be configured.');
}

const app = getApps()[0] || initializeApp({
  credential: applicationDefault(),
  projectId
});

module.exports = {
  auth: getAuth(app),
  db: getFirestore(app),
  projectId
};
