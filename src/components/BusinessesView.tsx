import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Package,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { Business, Product } from '../types';

interface BusinessesViewProps {
  businesses: Business[];
  products: Product[];
  onSaveBusiness: (biz: Omit<Business, 'id' | 'createdAt'> & { id?: string }) => void;
  onDeleteBusiness: (id: string) => void;
  onSaveProduct: (prod: Omit<Product, 'id'> & { id?: string }) => void;
  onDeleteProduct: (id: string) => void;
  onOpenContentForProduct: (businessId: string, productId?: string) => void;
}

export const BusinessesView: React.FC<BusinessesViewProps> = ({
  businesses,
  products,
  onSaveBusiness,
  onDeleteBusiness,
  onSaveProduct,
  onDeleteProduct,
  onOpenContentForProduct,
}) => {
  const { t, formatCurrency } = useI18n();
  const [selectedBizId, setSelectedBizId] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [bizModalOpen, setBizModalOpen] = useState(false);
  const [editingBizId, setEditingBizId] = useState<string | undefined>(undefined);
  const [bizForm, setBizForm] = useState({
    name: '',
    sector: '',
    model: '',
    audience: '',
    valueProposition: '',
    currency: 'USD',
    status: 'activo' as Business['status'],
  });

  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProdId, setEditingProdId] = useState<string | undefined>(undefined);
  const [prodForm, setProdForm] = useState({
    businessId: '',
    name: '',
    category: '',
    price: 0,
    cost: 0,
    stockOrType: '',
    description: '',
    status: 'activo' as Product['status'],
  });

  const [confirmDelete, setConfirmDelete] = useState<
    { kind: 'business' | 'product'; id: string; name: string } | null
  >(null);

  const openNewBusiness = () => {
    setEditingBizId(undefined);
    setBizForm({
      name: '',
      sector: '',
      model: '',
      audience: '',
      valueProposition: '',
      currency: 'USD',
      status: 'activo',
    });
    setBizModalOpen(true);
  };

  const openEditBusiness = (biz: Business) => {
    setEditingBizId(biz.id);
    setBizForm({
      name: biz.name,
      sector: biz.sector,
      model: biz.model,
      audience: biz.audience,
      valueProposition: biz.valueProposition,
      currency: biz.currency,
      status: biz.status,
    });
    setBizModalOpen(true);
  };

  const handleSubmitBusiness = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bizForm.name.trim()) return;
    onSaveBusiness({ ...bizForm, id: editingBizId });
    setBizModalOpen(false);
  };

  const openNewProduct = (defaultBizId?: string) => {
    setEditingProdId(undefined);
    setProdForm({
      businessId: defaultBizId || businesses[0]?.id || '',
      name: '',
      category: '',
      price: 0,
      cost: 0,
      stockOrType: '',
      description: '',
      status: 'activo',
    });
    setProdModalOpen(true);
  };

  const openEditProduct = (prod: Product) => {
    setEditingProdId(prod.id);
    setProdForm({
      businessId: prod.businessId,
      name: prod.name,
      category: prod.category,
      price: prod.price,
      cost: prod.cost,
      stockOrType: prod.stockOrType,
      description: prod.description,
      status: prod.status,
    });
    setProdModalOpen(true);
  };

  const handleSubmitProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodForm.name.trim() || !prodForm.businessId) return;
    onSaveProduct({ ...prodForm, id: editingProdId });
    setProdModalOpen(false);
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedBizId !== 'all' && p.businessId !== selectedBizId) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [products, selectedBizId, search]);

  const bizMap = useMemo(
    () => new Map(businesses.map((b) => [b.id, b])),
    [businesses]
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t('biz.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{t('biz.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openNewBusiness}
            className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-cyan-500 via-violet-500 to-fuchsia-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('biz.newBusiness')}</span>
          </button>
          <button
            type="button"
            disabled={businesses.length === 0}
            onClick={() => openNewProduct(selectedBizId !== 'all' ? selectedBizId : undefined)}
            className="min-h-[42px] px-4 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-slate-100 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Package className="w-4 h-4 text-cyan-300" />
            <span>{t('biz.newProduct')}</span>
          </button>
        </div>
      </div>

      {/* Businesses Grid */}
      <section className="space-y-4">
        <h2 className="text-base font-display font-semibold text-white">
          {t('biz.portfolio', { count: businesses.length })}
        </h2>

        {businesses.length === 0 ? (
          <div className="business-glass rounded-2xl p-10 text-center space-y-3">
            <Briefcase className="w-8 h-8 text-cyan-400 mx-auto" />
            <h3 className="text-base font-semibold text-white">{t('biz.emptyTitle')}</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">{t('biz.emptyBody')}</p>
            <button
              type="button"
              onClick={openNewBusiness}
              className="min-h-[42px] px-5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30 transition-colors cursor-pointer"
            >
              {t('biz.createFirst')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {businesses.map((biz) => {
              const bizProducts = products.filter((p) => p.businessId === biz.id);
              return (
                <article
                  key={biz.id}
                  className="business-card-3d rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-400">
                          {biz.sector} ·{' '}
                          <span
                            className={
                              biz.status === 'activo'
                                ? 'text-emerald-300'
                                : biz.status === 'lanzamiento'
                                  ? 'text-cyan-300'
                                  : 'text-amber-300'
                            }
                          >
                            {biz.status === 'activo'
                              ? t('common.active')
                              : biz.status === 'lanzamiento'
                                ? t('common.launch')
                                : t('common.paused')}
                          </span>
                        </p>
                        <h3 className="mt-1 text-lg font-display font-semibold text-white">
                          {biz.name}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditBusiness(biz)}
                          aria-label={`${t('common.edit')} ${biz.name}`}
                          className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({ kind: 'business', id: biz.id, name: biz.name })
                          }
                          aria-label={`${t('common.delete')} ${biz.name}`}
                          className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      {biz.valueProposition || t('biz.noValueProp')}
                    </p>

                    <div className="text-xs text-slate-400 space-y-1 pt-2 border-t border-slate-800/80">
                      <p>
                        <span className="text-slate-500">{t('biz.model')}</span> {biz.model}
                      </p>
                      <p>
                        <span className="text-slate-500">{t('biz.audience')}</span> {biz.audience}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
                    <span className="text-xs font-mono tabular-nums text-cyan-300">
                      {bizProducts.length === 1
                        ? t('biz.productCountOne')
                        : t('biz.productCount', { count: bizProducts.length })}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openNewProduct(biz.id)}
                        className="min-h-[34px] px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                      >
                        {t('biz.addProdShort')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenContentForProduct(biz.id)}
                        className="min-h-[34px] px-3 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/35 text-xs font-medium text-violet-100 inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{t('biz.contentBtn')}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Products Catalog */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-semibold text-white">
              {t('biz.catalog', { count: filteredProducts.length })}
            </h2>
            <p className="text-xs text-slate-400">{t('biz.marginSub')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('biz.searchProduct')}
                aria-label={t('biz.searchProduct')}
                className="min-h-[40px] w-full sm:w-56 pl-9 pr-3 rounded-xl bg-slate-900/80 border border-slate-700/80 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <select
              value={selectedBizId}
              onChange={(e) => setSelectedBizId(e.target.value)}
              aria-label={t('biz.filterBizAria')}
              className="min-h-[40px] rounded-xl bg-slate-900/80 border border-slate-700/80 px-3 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              <option value="all">{t('biz.allBusinesses')}</option>
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="business-glass rounded-2xl p-8 text-center space-y-2">
            <p className="text-sm font-medium text-slate-200">{t('biz.noProductsTitle')}</p>
            <p className="text-xs text-slate-400">{t('biz.noProductsBody')}</p>
          </div>
        ) : (
          <div className="business-glass rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs text-slate-400">
                    <th className="py-3.5 px-4 font-medium">{t('biz.colProduct')}</th>
                    <th className="py-3.5 px-4 font-medium">{t('biz.colBusiness')}</th>
                    <th className="py-3.5 px-4 font-medium text-right">{t('biz.colPrice')}</th>
                    <th className="py-3.5 px-4 font-medium text-right">{t('biz.colCost')}</th>
                    <th className="py-3.5 px-4 font-medium text-right">{t('biz.colMargin')}</th>
                    <th className="py-3.5 px-4 font-medium text-right">{t('biz.colActions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {filteredProducts.map((prod) => {
                    const biz = bizMap.get(prod.businessId);
                    const margin =
                      prod.price > 0
                        ? Math.round(((prod.price - prod.cost) / prod.price) * 100)
                        : 0;
                    return (
                      <tr
                        key={prod.id}
                        className="hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-white">{prod.name}</p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {prod.category} · {prod.stockOrType || t('biz.standard')}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-300">
                          {biz?.name || t('biz.unassigned')}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white font-medium">
                          {formatCurrency(prod.price)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-400">
                          {formatCurrency(prod.cost)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                          <span
                            className={
                              margin >= 60
                                ? 'text-emerald-300'
                                : margin >= 35
                                  ? 'text-cyan-300'
                                  : 'text-amber-300'
                            }
                          >
                            {margin}%
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenContentForProduct(prod.businessId, prod.id)}
                              className="min-h-[34px] px-2.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/30 text-xs text-violet-200 transition-colors cursor-pointer"
                            >
                              {t('biz.generateCopy')}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditProduct(prod)}
                              aria-label={`${t('common.edit')} ${prod.name}`}
                              className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({ kind: 'product', id: prod.id, name: prod.name })
                              }
                              aria-label={`${t('common.delete')} ${prod.name}`}
                              className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Modal: Create/Edit Business */}
      {bizModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="business-glass w-full max-w-lg rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-display font-semibold text-white">
                {editingBizId ? t('biz.modalEditBiz') : t('biz.modalNewBiz')}
              </h3>
              <button
                type="button"
                onClick={() => setBizModalOpen(false)}
                aria-label={t('common.close')}
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitBusiness} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('biz.fieldName')}
                </label>
                <input
                  required
                  type="text"
                  value={bizForm.name}
                  onChange={(e) => setBizForm({ ...bizForm, name: e.target.value })}
                  placeholder={t('biz.fieldNamePh')}
                  className="w-full min-h-[42px] rounded-xl bg-slate-950/85 border border-slate-700 px-3.5 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t('biz.fieldSector')}
                  </label>
                  <input
                    type="text"
                    value={bizForm.sector}
                    onChange={(e) => setBizForm({ ...bizForm, sector: e.target.value })}
                    placeholder={t('biz.fieldSectorPh')}
                    className="w-full min-h-[42px] rounded-xl bg-slate-950/85 border border-slate-700 px-3.5 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t('biz.fieldStatus')}
                  </label>
                  <select
                    value={bizForm.status}
                    onChange={(e) =>
                      setBizForm({ ...bizForm, status: e.target.value as Business['status'] })
                    }
                    className="w-full min-h-[42px] rounded-xl bg-slate-950/85 border border-slate-700 px-3.5 text-sm text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option value="activo">{t('common.active')}</option>
                    <option value="lanzamiento">{t('common.launch')}</option>
                    <option value="pausado">{t('common.paused')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('biz.fieldModel')}
                </label>
                <input
                  type="text"
                  value={bizForm.model}
                  onChange={(e) => setBizForm({ ...bizForm, model: e.target.value })}
                  placeholder={t('biz.fieldModelPh')}
                  className="w-full min-h-[42px] rounded-xl bg-slate-950/85 border border-slate-700 px-3.5 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('biz.fieldAudience')}
                </label>
                <input
                  type="text"
                  value={bizForm.audience}
                  onChange={(e) => setBizForm({ ...bizForm, audience: e.target.value })}
                  placeholder={t('biz.fieldAudiencePh')}
                  className="w-full min-h-[42px] rounded-xl bg-slate-950/85 border border-slate-700 px-3.5 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('biz.fieldValueProp')}
                </label>
                <textarea
                  rows={3}
                  value={bizForm.valueProposition}
                  onChange={(e) =>
                    setBizForm({ ...bizForm, valueProposition: e.target.value })
                  }
                  placeholder={t('biz.fieldValuePropPh')}
                  className="w-full rounded-xl bg-slate-950/85 border border-slate-700 p-3 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBizModalOpen(false)}
                  className="min-h-[42px] px-4 rounded-xl bg-white/5 hover:bg-white/10 text-sm text-slate-300 cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-sm font-semibold text-white cursor-pointer"
                >
                  {editingBizId ? t('common.saveChanges') : t('biz.createBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create/Edit Product */}
      {prodModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="business-glass w-full max-w-lg rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-display font-semibold text-white">
                {editingProdId ? t('biz.modalEditProd') : t('biz.modalNewProd')}
              </h3>
              <button
                type="button"
                onClick={() => setProdModalOpen(false)}
                aria-label={t('common.close')}
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitProduct} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('biz.fieldLinkedBiz')}
                </label>
                <select
                  required
                  value={prodForm.businessId}
                  onChange={(e) => setProdForm({ ...prodForm, businessId: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl bg-slate-950/85 border border-slate-700 px-3.5 text-sm text-white focus:outline-none focus:border-cyan-400"
                >
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t('biz.fieldProdName')}
                  </label>
                  <input
                    required
                    type="text"
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                    placeholder={t('biz.fieldProdNamePh')}
                    className="w-full min-h-[42px] rounded-xl bg-slate-950/85 border border-slate-700 px-3.5 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t('biz.fieldCategory')}
                  </label>
                  <input
                    type="text"
                    value={prodForm.category}
                    onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                    placeholder={t('biz.fieldCategoryPh')}
                    className="w-full min-h-[42px] rounded-xl bg-slate-950/85 border border-slate-700 px-3.5 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t('biz.fieldPrice')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={prodForm.price}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, price: Number(e.target.value) })
                    }
                    className="w-full min-h-[42px] rounded-xl bg-slate-950/85 border border-slate-700 px-3.5 text-sm font-mono text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t('biz.fieldCost')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={prodForm.cost}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, cost: Number(e.target.value) })
                    }
                    className="w-full min-h-[42px] rounded-xl bg-slate-950/85 border border-slate-700 px-3.5 text-sm font-mono text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t('biz.fieldStock')}
                  </label>
                  <input
                    type="text"
                    value={prodForm.stockOrType}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, stockOrType: e.target.value })
                    }
                    placeholder={t('biz.fieldStockPh')}
                    className="w-full min-h-[42px] rounded-xl bg-slate-950/85 border border-slate-700 px-3.5 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('biz.fieldDesc')}
                </label>
                <textarea
                  rows={3}
                  value={prodForm.description}
                  onChange={(e) =>
                    setProdForm({ ...prodForm, description: e.target.value })
                  }
                  placeholder={t('biz.fieldDescPh')}
                  className="w-full rounded-xl bg-slate-950/85 border border-slate-700 p-3 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProdModalOpen(false)}
                  className="min-h-[42px] px-4 rounded-xl bg-white/5 hover:bg-white/10 text-sm text-slate-300 cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-sm font-semibold text-white cursor-pointer"
                >
                  {editingProdId ? t('common.saveChanges') : t('biz.addProdBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation dialog */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="business-glass w-full max-w-sm rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-display font-semibold text-white">
              {confirmDelete.kind === 'business' ? t('biz.delBizTitle') : t('biz.delProdTitle')}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {confirmDelete.kind === 'business'
                ? t('biz.delBizBody', { name: confirmDelete.name })
                : t('biz.delProdBody', { name: confirmDelete.name })}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[40px] px-4 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmDelete.kind === 'business') {
                    onDeleteBusiness(confirmDelete.id);
                  } else {
                    onDeleteProduct(confirmDelete.id);
                  }
                  setConfirmDelete(null);
                }}
                className="min-h-[40px] px-4 rounded-xl bg-rose-500/85 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                {t('common.confirmDelete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
