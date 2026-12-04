import { Search, Plus } from 'lucide-react';
import { formatKes } from '../services/storeClient';
import type { DepartmentCategory, Product } from '../types';

export type CategoryFilter = 'All' | DepartmentCategory;

interface CatalogSectionProps {
  products: Product[];
  selectedCategory: CategoryFilter;
  onSelectCategory: (cat: CategoryFilter) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onInspectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

const CATEGORIES: CategoryFilter[] = ['All', 'Women', 'Men', 'Kids', 'Cosmetics', 'Shoes'];

export function CatalogSection({
  products,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  onInspectProduct,
  onQuickAdd,
}: CatalogSectionProps) {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filtered = products.filter((p) => {
    if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
    if (normalizedQuery) {
      return (
        p.title.toLowerCase().includes(normalizedQuery) ||
        p.sku.toLowerCase().includes(normalizedQuery) ||
        p.category.toLowerCase().includes(normalizedQuery) ||
        p.description.toLowerCase().includes(normalizedQuery)
      );
    }
    return true;
  });

  return (
    <section id="catalog-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {/* Toolbar: Department Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#E4E1DA] pb-6">
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-[0.2em] text-[#57544E]">
            Live Catalog · {filtered.length} Item{filtered.length === 1 ? '' : 's'}
          </p>
          <div className="flex flex-wrap items-center gap-2 sm:gap-5">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategory(cat)}
                  className={`pb-1.5 text-sm border-b-2 transition-colors ${
                    active
                      ? 'border-[#141413] text-[#141413] font-semibold'
                      : 'border-transparent text-[#57544E] hover:text-[#141413]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#57544E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search pieces, SKUs..."
            className="w-full pl-9 pr-3 py-2.5 bg-white border border-[#E4E1DA] text-sm text-[#141413] placeholder:text-[#8E8A82] focus:outline-none focus:border-[#141413]"
          />
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E4E1DA] p-12 text-center space-y-3">
          <p className="font-display text-2xl text-[#141413]">No matching pieces found</p>
          <p className="text-sm text-[#57544E]">
            Clear your search or switch departments to inspect available stock.
          </p>
          <button
            type="button"
            onClick={() => {
              onSelectCategory('All');
              onSearchChange('');
            }}
            className="mt-2 px-5 py-2.5 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.14em]"
          >
            View All Departments
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10">
          {filtered.map((product) => {
            const outOfStock = product.stockQty <= 0;
            return (
              <article key={product.id} className="group flex flex-col">
                {/* Editorial Frame */}
                <button
                  type="button"
                  onClick={() => onInspectProduct(product)}
                  className="relative aspect-[3/4] w-full bg-[#ECE9E2] border border-[#E4E1DA] overflow-hidden text-left focus:outline-none"
                >
                  <img
                    src={product.imageUrl}
                    alt={product.title}
                    loading="lazy"
                    className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
                  />
                  {outOfStock && (
                    <div className="absolute inset-0 bg-[#141413]/55 flex items-center justify-center">
                      <span className="text-xs uppercase tracking-[0.2em] text-[#F8F7F4] font-medium">
                        Sold Out
                      </span>
                    </div>
                  )}
                </button>

                {/* Unboxed Minimal Metadata */}
                <div className="pt-3.5 flex-1 flex flex-col justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-wider text-[#57544E]">
                      <span>{product.category}</span>
                      <span className="tabular-nums">
                        {outOfStock
                          ? 'Out of stock'
                          : product.stockQty <= 4
                            ? `${product.stockQty} left`
                            : `${product.stockQty} in stock`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectProduct(product)}
                      className="text-left font-medium text-[15px] leading-snug text-[#141413] hover:text-[#8C5A3C] transition-colors line-clamp-2"
                    >
                      {product.title}
                    </button>
                  </div>

                  <div className="pt-1 flex items-center justify-between gap-3 border-t border-[#E4E1DA]/70">
                    <span className="font-mono text-sm font-medium tabular-nums text-[#141413]">
                      {formatKes(product.priceKes)}
                    </span>
                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => onQuickAdd(product)}
                      className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.14em] font-medium text-[#141413] hover:text-[#8C5A3C] disabled:opacity-40 disabled:cursor-not-allowed py-1.5 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{outOfStock ? 'Unavailable' : 'Add to Bag'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
