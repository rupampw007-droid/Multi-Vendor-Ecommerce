import { model } from './weights';

interface Item {
  id: string;
  category: string;
  subCategory: string;
  sale_price: number;
  totalSales: number;
}

function valid(value: unknown): value is Item {
  if (!value || typeof value !== 'object') return false;
  const item = value as Item;
  return [item.id, item.category, item.subCategory].every(
    field => typeof field === 'string' && field.length > 0 && field.length <= 200
  ) && Number.isFinite(item.sale_price) && item.sale_price >= 0 &&
    Number.isSafeInteger(item.totalSales) && item.totalSales >= 0;
}

export function rank(items: unknown, history: unknown): string[] | null {
  if (!Array.isArray(items) || !Array.isArray(history) ||
      items.length > 100 || history.length > 50 ||
      !items.every(valid) || !history.every(valid)) return null;

  const seen = new Set(history.map(item => item.id));
  const maxSales = Math.log1p(Math.max(1, ...items.map(item => item.totalSales)));
  const score = (item: Item) => {
    const sales = Math.log1p(item.totalSales) / maxSales;
    if (!history.length) return sales;
    // Best matching interest avoids averaging unrelated shopping intents.
    return Math.max(...history.map(seed => {
      const same = seed.category === item.category;
      const features = [
        Number(same),
        Number(same && seed.subCategory === item.subCategory),
        (1 + Math.min(seed.sale_price, item.sale_price)) /
          (1 + Math.max(seed.sale_price, item.sale_price)),
        sales,
      ];
      return features.reduce((sum, x, i) => sum + x * model.weights[i], model.bias);
    }));
  };
  return items.filter(item => !seen.has(item.id))
    .map(item => ({ id: item.id, score: score(item) }))
    .sort((a, b) => b.score - a.score).map(item => item.id);
}
