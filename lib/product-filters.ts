/** فلاتر قائمة المنتجات — تُطبّق على استعلام Supabase في الراوت */

export interface ProductFilterValues {
  q?: string;
  categoryId?: string;
  isActive?: boolean;
}

export function parseProductFilters(
  searchParams: URLSearchParams
): ProductFilterValues {
  const f: ProductFilterValues = {};

  const q = searchParams.get("q")?.trim();
  if (q) f.q = q;

  const categoryId = searchParams.get("categoryId")?.trim();
  if (categoryId && categoryId !== "all") f.categoryId = categoryId;

  const isActive = searchParams.get("isActive");
  if (isActive === "true") f.isActive = true;
  else if (isActive === "false") f.isActive = false;

  return f;
}
