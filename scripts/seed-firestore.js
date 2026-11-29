const { db } = require('../src/firebase');

const demoProducts = [
  ['rice', 'Miniket rice', 'Rice and grains', 'Premium · 5 kg', 420, 'In stock', '🌾', 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=500&q=80'],
  ['nazir', 'Nazirshail rice', 'Rice and grains', 'Regular · 5 kg', 390, 'In stock', '🌾', 'https://images.unsplash.com/photo-1536304929831-ee1ca9d44906?auto=format&fit=crop&w=500&q=80'],
  ['chinigura', 'Chinigura Aromatic Rice', 'Rice and grains', 'Polao grade · 1 kg', 160, 'In stock', '🍚', 'https://images.unsplash.com/photo-1516684732162-798a0062be99?auto=format&fit=crop&w=500&q=80'],
  ['atta', 'Wheat atta', 'Rice and grains', 'Chakki whole wheat · 2 kg', 110, 'In stock', '🥖', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=500&q=80'],
  ['maida', 'Refined Maida', 'Rice and grains', 'Super refined · 1 kg', 75, 'In stock', '🌾', 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?auto=format&fit=crop&w=500&q=80'],
  ['suji', 'Semolina Suji', 'Rice and grains', 'Roast grade · 500 g', 45, 'In stock', '🥣', 'https://images.unsplash.com/photo-1608755728617-aefab37d2edd?auto=format&fit=crop&w=500&q=80'],
  ['dal', 'Masoor dal', 'Pulses', 'Deshi whole · 1 kg', 145, 'In stock', '🫘', 'https://images.unsplash.com/photo-1585994192701-f1a505c817ee?auto=format&fit=crop&w=500&q=80'],
  ['moong', 'Moong dal', 'Pulses', 'Yellow split · 1 kg', 165, 'Low stock', '🫘', 'https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=500&q=80'],
  ['chola', 'Chickpeas / Chola', 'Pulses', 'Australian brown · 1 kg', 120, 'In stock', '🫘', 'https://images.unsplash.com/photo-1515543904379-3d757afe72e3?auto=format&fit=crop&w=500&q=80'],
  ['anchor', 'Anchor dal', 'Pulses', 'Cooking grade · 1 kg', 85, 'In stock', '🫘', 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=500&q=80'],
  ['oil', 'Soybean oil', 'Oil', 'Fortified · 2 L', 328, 'In stock', '🫙', 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=500&q=80'],
  ['mustard', 'Pure Mustard oil', 'Oil', 'Cold pressed ghani · 1 L', 240, 'In stock', '🍾', 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=500&q=80'],
  ['ghee', 'Deshi Cow Ghee', 'Oil', 'Aromatic · 500 g', 480, 'In stock', '🧈', 'https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=500&q=80'],
  ['sunflower', 'Sunflower Cooking Oil', 'Oil', 'Heart healthy · 2 L', 410, 'In stock', '🌻', 'https://images.unsplash.com/photo-1590779033100-9f60a05a013d?auto=format&fit=crop&w=500&q=80'],
  ['potato', 'Potato', 'Produce', 'Storage grade · 2 kg', 70, 'In stock', '🥔', 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=500&q=80'],
  ['onion', 'Deshi Onion', 'Produce', 'Local farm fresh · 1 kg', 65, 'In stock', '🧅', 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=500&q=80'],
  ['garlic', 'Garlic / Roshun', 'Produce', 'Grade A · 500 g', 95, 'In stock', '🧄', 'https://images.unsplash.com/photo-1540148426945-6cf22a6b2383?auto=format&fit=crop&w=500&q=80'],
  ['ginger', 'Fresh Ginger / Ada', 'Produce', 'Cleaned roots · 500 g', 110, 'In stock', '🫚', 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=500&q=80'],
  ['turmeric', 'Turmeric powder', 'Spices', 'Purity tested · 200 g', 70, 'In stock', '🟡', 'https://images.unsplash.com/photo-1615485500704-8e990f9900f7?auto=format&fit=crop&w=500&q=80'],
  ['chili', 'Red Chili powder', 'Spices', 'Sun-dried hot · 200 g', 85, 'In stock', '🌶️', 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=500&q=80'],
  ['coriander', 'Coriander / Dhonia', 'Spices', 'Freshly ground · 200 g', 60, 'In stock', '🌿', 'https://images.unsplash.com/photo-1599940824399-b87987ceb72a?auto=format&fit=crop&w=500&q=80'],
  ['cumin', 'Cumin seed / Jeera', 'Spices', 'Aromatic whole · 100 g', 110, 'In stock', '🌰', 'https://images.unsplash.com/photo-1596040033282-3e2840049216?auto=format&fit=crop&w=500&q=80'],
  ['salt', 'Iodized table salt', 'Spices', 'Vacuum refined · 1 kg', 40, 'In stock', '🧂', 'https://images.unsplash.com/photo-1518110925495-5fe2fda0442c?auto=format&fit=crop&w=500&q=80'],
  ['sugar', 'Deshi Cane Sugar', 'Spices', 'Unrefined brown · 1 kg', 135, 'In stock', '🍬', 'https://images.unsplash.com/photo-1581441363689-1f3c3c414635?auto=format&fit=crop&w=500&q=80']
];

async function seed() {
  if (process.env.SEED_DEMO_DATA !== 'true' || (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_DATA_IN_PRODUCTION !== 'true')) {
    throw new Error('Set SEED_DEMO_DATA=true. In production, also set ALLOW_DEMO_DATA_IN_PRODUCTION=true for an intentional demo-data refresh.');
  }
  let created = 0;
  let updated = 0;
  for (const [id, name, category, detail, price, stock, emoji, image_url] of demoProducts) {
    const ref = db.collection('products').doc(id);
    const existing = await ref.get();
    const stockQuantity = ({ rice: 80, nazir: 64, chinigura: 42, atta: 35, maida: 28, suji: 24, dal: 52, moong: 12, chola: 31, anchor: 45, oil: 38, mustard: 18, ghee: 9, sunflower: 16, potato: 95, onion: 72, garlic: 22, ginger: 19, turmeric: 27, chili: 25, coriander: 21, cumin: 14, salt: 110, sugar: 48 })[id] ?? 20;
    const data = {
      name, category, detail, price, emoji, image_url,
      stockQuantity,
      stock: stockQuantity <= 15 ? 'Low stock' : 'In stock',
      active: true,
      demo: true,
      demoData: true,
      stockSource: 'Simulated opening stock for portfolio demonstration',
      qualityStatus: 'Pending physical inspection — sample product data',
      qualityNote: 'This is demonstration data. No physical batch inspection has been recorded.',
      reorderPoint: 15,
      createdAt: existing.exists ? (existing.data().createdAt || new Date()) : new Date(),
      updatedAt: new Date()
    };
    if (existing.exists) {
      await ref.set(data, { merge: true });
      updated += 1;
    } else {
      await ref.create(data);
      created += 1;
    }
  }
  console.log(`Demo catalogue refreshed: ${created} created, ${updated} updated. Quantities are simulated; quality is pending physical inspection.`);
}

seed().catch(error => {
  console.error('Firestore seed failed:', error.message);
  process.exitCode = 1;
});
