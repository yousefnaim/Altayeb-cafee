/** أدوات ترقيم الصفحات المشتركة (باك) */

export interface PageParams {
  page: number;
  limit: number;
  skip: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/** يقرأ page/limit من الكويري ويحسب skip (بحدود آمنة) */
export function readPageParams(
  searchParams: URLSearchParams,
  defaultLimit = DEFAULT_LIMIT
): PageParams {
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const rawLimit =
    parseInt(searchParams.get("limit") ?? String(defaultLimit), 10) ||
    defaultLimit;
  const limit = Math.min(MAX_LIMIT, Math.max(1, rawLimit));
  return { page, limit, skip: (page - 1) * limit };
}

/** يبني كائن الصفحة القياسي */
export function pagedResult<T>(
  items: T[],
  total: number,
  { page, limit }: PageParams
): Paged<T> {
  return {
    items,
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}
