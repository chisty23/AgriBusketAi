const { FieldValue, Timestamp } = require('firebase-admin/firestore');
const { db } = require('../firebase');

const collections = {
  users: 'users',
  products: 'products',
  orders: 'orders',
  receipts: 'stockReceipts',
  stockLots: 'stockLots',
  deliveries: 'deliveries'
};

function documentData(snapshot) {
  return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null;
}

async function getDocument(collection, id) {
  return documentData(await db.collection(collection).doc(String(id)).get());
}

async function listDocuments(collection, query) {
  let ref = db.collection(collection);
  if (query) ref = query(ref);
  const snapshot = await ref.get();
  return snapshot.docs.map(documentData);
}

async function listOrdersForUser(uid) {
  return listDocuments(collections.orders, ref =>
    ref.where('userId', '==', uid).orderBy('createdAt', 'desc').limit(100));
}

async function listOrdersSince(date) {
  return listDocuments(collections.orders, ref =>
    ref.where('createdAt', '>=', Timestamp.fromDate(date)).orderBy('createdAt', 'desc').limit(1000));
}

module.exports = {
  FieldValue,
  Timestamp,
  collections,
  db,
  documentData,
  getDocument,
  listDocuments,
  listOrdersForUser,
  listOrdersSince
};
