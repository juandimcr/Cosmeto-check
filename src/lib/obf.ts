export interface Product {
  code: string;
  name: string;
  brand: string;
  ingredients: string;
  image?: string;
}

const BASE = 'https://world.openbeautyfacts.org';
const FIELDS = 'code,product_name,brands,ingredients_text,ingredients_text_es,ingredients_text_en,image_front_small_url';

interface RawProduct {
  code?: string;
  product_name?: string;
  brands?: string;
  ingredients_text?: string;
  ingredients_text_es?: string;
  ingredients_text_en?: string;
  image_front_small_url?: string;
}

export function toProduct(p: RawProduct): Product {
  return {
    code: p.code ?? '',
    name: (p.product_name ?? '').trim() || 'Producto sin nombre',
    brand: (p.brands ?? '').split(',')[0].trim(),
    ingredients: (p.ingredients_text_es || p.ingredients_text || p.ingredients_text_en || '').trim(),
    image: p.image_front_small_url || undefined,
  };
}

export const isBarcode = (s: string) => /^\d{8,14}$/.test(s.trim());

export async function searchProducts(term: string, signal?: AbortSignal): Promise<Product[]> {
  const q = term.trim();
  if (isBarcode(q)) {
    const res = await fetch(`${BASE}/api/v2/product/${q}.json`, { signal });
    if (!res.ok) throw new Error('http ' + res.status);
    const json = (await res.json()) as { status?: number; product?: RawProduct };
    return json.status === 1 && json.product ? [toProduct({ ...json.product, code: json.product.code ?? q })] : [];
  }
  const url = `${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&json=1&page_size=20&fields=${FIELDS}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('http ' + res.status);
  const json = (await res.json()) as { products?: RawProduct[] };
  return (json.products ?? []).map(toProduct).filter((p) => p.name);
}
