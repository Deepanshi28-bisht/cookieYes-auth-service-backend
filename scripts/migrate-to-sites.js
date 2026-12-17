// One-off migration from "one banner per user" to "many sites per user".
//
//   npm run migrate:sites
//
// For every user it creates one Site that reuses the user's old publicId,
// so <script data-site-id="..."> tags already pasted on live websites keep
// working, then moves that user's categories, cookies and banner settings
// onto the site. Safe to run more than once: users who already have a site
// are only re-checked for leftover documents.
//
// Uses the raw MongoDB collections (Model.collection) for the old fields,
// because the Mongoose schemas no longer know about `user` / `publicId` on
// these documents and would silently ignore them.
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const Site = require('../src/models/site.model');
const Category = require('../src/models/category.model');
const Cookie = require('../src/models/cookie.model');
const BannerSettings = require('../src/models/bannerSettings.model');

// Old unique indexes keyed on `user`. Left in place, every new document
// (which has no `user`) would collide with the next one on user: null.
const OLD_INDEXES = [
  [Category, 'user_1_key_1'],
  [BannerSettings, 'user_1'],
  ['users', 'publicId_1'],
];

async function dropIndexIfExists(collection, name) {
  try {
    await collection.dropIndex(name);
    console.log(`  dropped index ${collection.collectionName}.${name}`);
  } catch (err) {
    // 27 = IndexNotFound, 26 = NamespaceNotFound (collection doesn't exist yet)
    if (err.code !== 27 && err.code !== 26) throw err;
  }
}

async function migrate() {
  await connectDB();
  const db = mongoose.connection.db;

  console.log('Dropping old user-keyed indexes…');
  for (const [model, name] of OLD_INDEXES) {
    const collection = typeof model === 'string' ? db.collection(model) : model.collection;
    await dropIndexIfExists(collection, name);
  }

  const users = await db.collection('users').find({}, { projection: { email: 1, publicId: 1 } }).toArray();
  console.log(`Migrating ${users.length} user(s)…`);

  let created = 0;
  for (const user of users) {
    let site = await Site.findOne({ user: user._id }).sort('createdAt');
    if (!site) {
      // publicId is passed in, so the model's hook keeps it instead of generating a new one.
      // A user who never had one (registered after the switch) gets a fresh id.
      site = await Site.create({ user: user._id, name: 'My website', publicId: user.publicId || undefined });
      created += 1;
    }

    const filter = { user: user._id };
    const update = { $set: { site: site._id }, $unset: { user: '' } };
    const [categories, cookies, settings] = await Promise.all([
      Category.collection.updateMany(filter, update),
      Cookie.collection.updateMany(filter, update),
      BannerSettings.collection.updateMany(filter, update),
    ]);

    console.log(
      `  ${user.email} → site ${site.publicId}` +
        ` (moved ${categories.modifiedCount} categories, ${cookies.modifiedCount} cookies, ${settings.modifiedCount} settings)`
    );
  }

  // The old publicId now lives on the site; take it off the user documents.
  await db.collection('users').updateMany({ publicId: { $exists: true } }, { $unset: { publicId: '' } });

  console.log('Building the new indexes…');
  await Promise.all([Site.syncIndexes(), Category.syncIndexes(), Cookie.syncIndexes(), BannerSettings.syncIndexes()]);

  console.log(`Done. ${created} site(s) created.`);
}

migrate()
  .then(() => mongoose.disconnect())
  .catch(async (err) => {
    console.error('Migration failed:', err);
    await mongoose.disconnect();
    process.exit(1);
  });
