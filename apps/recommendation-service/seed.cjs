// Run with ts-node registered after Prisma generation. Local demo DB only.
const rows = require('./demo.json');
const products = rows.map(([title, category, subCategory, sale_price, totalSales]) => ({
  title: '[Demo] ' + title, slug: 'demo-rank-' + title.toLowerCase().replaceAll(' ', '-'),
  category, subCategory, sale_price, regular_price: sale_price + 200,
  totalSales, stock: 20, short_description: title, detailed_description: 'Demo listing for ' + title,
  colors: [], sizes: [], discount_codes: [], imageIds: [], isDeleted: false, status: 'Active',
}));
if (!process.argv.includes('--apply')) {
  console.table(products.map(({ title, sale_price }) => ({ title, sale_price })));
} else {
  const url = new URL(process.env.DATABASE_URL);
  const shopId = process.env.DEMO_SHOP_ID;
  if (url.protocol !== 'mongodb:' || !['localhost','127.0.0.1'].includes(url.hostname)
      || url.pathname !== '/marketplace_demo' || !/^[a-f\d]{24}$/i.test(shopId || '')) {
    throw Error('Expected local marketplace_demo and a valid DEMO_SHOP_ID');
  }
  require('ts-node').register({ transpileOnly: true, experimentalResolver: true });
  const { PrismaClient } = require('../../generated/prisma/client.ts');
  const db = new PrismaClient();
  async function seed() {
    await db.shops.findUniqueOrThrow({ where: { id: shopId } });
    for (const data of products) {
      await db.products.upsert({ where: { slug: data.slug }, update: {}, create: { ...data, shopId } });
    }
  }
  seed().catch(error => { console.error(error); process.exitCode = 1; })
    .finally(() => db.$disconnect());
}
