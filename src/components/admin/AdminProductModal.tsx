import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Plus, Trash2, Upload, X } from 'lucide-react';
import {
  IMG_FRAME,
  IMG_GALLERY_CARE,
  IMG_GALLERY_FINISH,
  IMG_GALLERY_PACKAGING,
  IMG_GALLERY_SCALE,
  IMG_GEODE,
  IMG_HERO,
  IMG_JHUMKA,
  IMG_RAW_KIT,
  IMG_WORKSHOP,
} from '../../data/seedData';
import type { Category, CategoryGroupItem, Product, ProductVariant } from '../../types/store';
import { sanitizeProductVariants, validateProductPayload } from '../../utils/commerce';

interface AdminProductModalProps {
  open: boolean;
  product: Product | null;
  categories: Category[];
  categoryGroups?: CategoryGroupItem[];
  adminToken: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

const DRAFT_KEY = 'kra_admin_product_draft_v1';

const PRESET_STUDIO_IMAGES = [
  { label: 'Hero Studio', url: IMG_HERO },
  { label: 'Floral Jhumka', url: IMG_JHUMKA },
  { label: 'Varmala Frame', url: IMG_FRAME },
  { label: 'Geode Tray', url: IMG_GEODE },
  { label: 'Raw Kit', url: IMG_RAW_KIT },
  { label: 'Workshop', url: IMG_WORKSHOP },
  { label: 'Finish Plate', url: IMG_GALLERY_FINISH },
  { label: 'Packaging Plate', url: IMG_GALLERY_PACKAGING },
  { label: 'Scale Plate', url: IMG_GALLERY_SCALE },
  { label: 'Care Plate', url: IMG_GALLERY_CARE },
];

export function AdminProductModal({
  open,
  product,
  categories,
  categoryGroups = [],
  adminToken,
  onClose,
  onSaved,
  onShowToast,
}: AdminProductModalProps) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [price, setPrice] = useState('');
  const [compareAtPrice, setCompareAtPrice] = useState('');
  const [description, setDescription] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [weight, setWeight] = useState('');
  const [material, setMaterial] = useState('');
  const [color, setColor] = useState('');
  const [finish, setFinish] = useState('');
  const [dispatchNote, setDispatchNote] = useState('');
  const [images, setImages] = useState<string[]>([IMG_HERO, IMG_GALLERY_FINISH, IMG_GALLERY_PACKAGING, IMG_GALLERY_CARE]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [inStock, setInStock] = useState(true);
  const [featured, setFeatured] = useState(false);
  const [customizable, setCustomizable] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [quickCatOpen, setQuickCatOpen] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [quickCatGroup, setQuickCatGroup] = useState('Finished Products');
  const [creatingCat, setCreatingCat] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors([]);
    if (product) {
      setName(product.name);
      setSku(product.sku);
      setCategoryId(product.categoryId);
      setPrice(String(product.price));
      setCompareAtPrice(product.compareAtPrice ? String(product.compareAtPrice) : '');
      setDescription(product.description);
      setHighlightsText(product.highlights.join('\n'));
      setDimensions(product.specs.dimensions);
      setWeight(product.specs.weight);
      setMaterial(product.specs.material);
      setColor(product.specs.color);
      setFinish(product.specs.finish);
      setDispatchNote(product.dispatchNote);
      setImages(product.images.length ? [...product.images] : [IMG_HERO]);
      setVariants(Array.isArray(product.variants) ? product.variants.map((v) => ({ ...v })) : []);
      setInStock(product.inStock);
      setFeatured(product.featured);
      setCustomizable(product.customizable);
    } else {
      try {
        const rawDraft = localStorage.getItem(DRAFT_KEY);
        if (rawDraft) {
          const d = JSON.parse(rawDraft);
          setName(d.name || '');
          setSku(d.sku || '');
          setCategoryId(d.categoryId || categories[0]?.id || '');
          setPrice(d.price || '');
          setCompareAtPrice(d.compareAtPrice || '');
          setDescription(d.description || '');
          setHighlightsText(d.highlightsText || '');
          setDimensions(d.dimensions || '10 cm x 10 cm x 0.8 cm');
          setWeight(d.weight || '120 grams');
          setMaterial(d.material || 'UV-Stabilized Epoxy Resin, Dried Florals');
          setColor(d.color || 'Royal Plum & Antique Gold');
          setFinish(d.finish || 'Mirror Gloss');
          setDispatchNote(d.dispatchNote || 'Handcrafted in Pune · Ships in 3–5 days');
          setImages(Array.isArray(d.images) && d.images.length ? d.images : [IMG_HERO, IMG_GALLERY_FINISH, IMG_GALLERY_PACKAGING, IMG_GALLERY_CARE]);
          setInStock(d.inStock ?? true);
          setFeatured(d.featured ?? false);
          setCustomizable(d.customizable ?? true);
          return;
        }
      } catch {
        // ignore draft parse errors
      }
      setName('');
      setSku('');
      setCategoryId(categories[0]?.id || '');
      setPrice('');
      setCompareAtPrice('');
      setDescription('');
      setHighlightsText('');
      setDimensions('10 cm x 10 cm x 0.8 cm');
      setWeight('120 grams');
      setMaterial('UV-Stabilized Epoxy Resin, Dried Florals');
      setColor('Royal Plum & Antique Gold');
      setFinish('Mirror Gloss');
      setDispatchNote('Handcrafted in Pune · Ships in 3–5 days');
      setImages([IMG_HERO, IMG_GALLERY_FINISH, IMG_GALLERY_PACKAGING, IMG_GALLERY_CARE]);
      setVariants([]);
      setInStock(true);
      setFeatured(false);
      setCustomizable(true);
    }
  }, [open, product, categories]);

  // Auto-save draft for new products per SOW 6.6
  useEffect(() => {
    if (!open || product) return;
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          name,
          sku,
          categoryId,
          price,
          compareAtPrice,
          description,
          highlightsText,
          dimensions,
          weight,
          material,
          color,
          finish,
          dispatchNote,
          images,
          inStock,
          featured,
          customizable,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [
    open,
    product,
    name,
    sku,
    categoryId,
    price,
    compareAtPrice,
    description,
    highlightsText,
    dimensions,
    weight,
    material,
    color,
    finish,
    dispatchNote,
    images,
    inStock,
    featured,
    customizable,
  ]);

  if (!open) return null;

  const selectedCategory = categories.find((c) => c.id === categoryId) || categories[0];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 5 - images.length);
    if (files.length === 0) return;
    setUploading(true);
    try {
      for (const file of files) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            filename: file.name,
            dataUrl,
            folder: 'products',
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { url: string };
          setImages((prev) => [...prev, data.url].slice(0, 5));
        } else {
          onShowToast('Upload failed (max 8 MB per image)');
        }
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddUrl = () => {
    if (!newImageUrl.trim()) return;
    if (images.length >= 5) {
      onShowToast('Maximum 5 images per product');
      return;
    }
    setImages((prev) => [...prev, newImageUrl.trim()]);
    setNewImageUrl('');
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleQuickCreateCategory = async () => {
    if (!quickCatName.trim()) {
      onShowToast('Enter a category name first');
      return;
    }
    setCreatingCat(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          name: quickCatName.trim(),
          group: quickCatGroup.trim() || 'Finished Products',
        }),
      });
      if (res.ok) {
        const created = (await res.json()) as Category;
        await onSaved();
        setCategoryId(created.id);
        setQuickCatName('');
        setQuickCatOpen(false);
        onShowToast(`Created category "${created.name}"`);
      } else {
        onShowToast('Could not create category');
      }
    } finally {
      setCreatingCat(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Partial<Product> = {
      name: name.trim(),
      sku: sku.trim() || undefined,
      categoryId: selectedCategory?.id,
      categoryName: selectedCategory?.name || 'Coasters',
      group: selectedCategory?.group || 'Finished Products',
      subCategory: selectedCategory?.name || 'Coasters',
      price: Number(price),
      compareAtPrice: compareAtPrice ? Number(compareAtPrice) : undefined,
      description: description.trim(),
      highlights: highlightsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      specs: {
        dimensions: dimensions.trim() || 'Standard Studio Size',
        weight: weight.trim() || '120 g',
        material: material.trim() || 'UV Epoxy Resin',
        color: color.trim() || 'Royal Plum & Gold',
        finish: finish.trim() || 'Mirror Gloss',
      },
      images,
      variants: sanitizeProductVariants(variants),
      inStock,
      status: inStock ? 'Active' : 'Out of Stock',
      featured,
      customizable,
      dispatchNote: dispatchNote.trim(),
    };

    const validationErrors = validateProductPayload(payload);
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors([]);
    setSaving(true);
    try {
      const url = product ? `/api/products/${product.id}` : '/api/products';
      const method = product ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        setErrors([err.error || 'Failed to save product.']);
        return;
      }
      if (!product) localStorage.removeItem(DRAFT_KEY);
      await onSaved();
      onShowToast(product ? `Updated "${name}"` : `Added "${name}" to catalog`);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241426]/55 p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={product ? 'Edit Product' : 'Add New Product'}
    >
      <div
        className="my-8 w-full max-w-3xl rounded-2xl border border-[#E8D8E3] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#EFE3EB] px-6 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#241426]">
              {product ? `Edit Product: ${product.name}` : 'Add New Resin Product'}
            </h2>
            {!product && (
              <p className="text-xs text-[#6B576D]">Draft auto-saved locally as you type</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product form"
            className="rounded-lg p-2 text-[#5E4B60] hover:bg-[#FCF8FA]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[78vh] overflow-y-auto p-6 space-y-5">
          {errors.length > 0 && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <ul className="list-disc pl-4 space-y-0.5">
                {errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prod-name" className="block text-xs font-semibold text-[#241426]">
                Product Name *
              </label>
              <input
                id="prod-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Royal Plum Agate Coaster Set"
                className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="prod-category" className="block text-xs font-semibold text-[#241426]">
                  Category *
                </label>
                <button
                  type="button"
                  onClick={() => setQuickCatOpen((v) => !v)}
                  className="text-[11px] font-semibold text-[#6A1B6D] hover:underline"
                >
                  {quickCatOpen ? 'Close' : '+ New Category'}
                </button>
              </div>
              <select
                id="prod-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] bg-white px-3 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.group} — {c.name}
                  </option>
                ))}
              </select>
              {quickCatOpen && (
                <div className="mt-2 rounded-lg border border-[#E8D8E3] bg-[#FCF8FA] p-2.5 space-y-2">
                  <input
                    type="text"
                    value={quickCatName}
                    onChange={(e) => setQuickCatName(e.target.value)}
                    placeholder="New category name (e.g. Wall Clocks)"
                    className="h-9 w-full rounded border border-[#D8C6D6] bg-white px-2.5 text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      list="quick-cat-groups"
                      value={quickCatGroup}
                      onChange={(e) => setQuickCatGroup(e.target.value)}
                      placeholder="Group (e.g. Finished Products)"
                      className="h-9 flex-1 rounded border border-[#D8C6D6] bg-white px-2.5 text-xs"
                    />
                    <datalist id="quick-cat-groups">
                      {(categoryGroups.length > 0
                        ? categoryGroups.map((g) => g.name)
                        : ['Finished Products', 'Raw Materials']
                      ).map((grpName) => (
                        <option key={grpName} value={grpName} />
                      ))}
                    </datalist>
                    <button
                      type="button"
                      disabled={creatingCat}
                      onClick={handleQuickCreateCategory}
                      className="h-9 rounded bg-[#6A1B6D] px-3 text-xs font-semibold text-white hover:bg-[#561359] disabled:opacity-60"
                    >
                      {creatingCat ? 'Adding...' : 'Add'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="prod-price" className="block text-xs font-semibold text-[#241426]">
                Selling Price (₹) *
              </label>
              <input
                id="prod-price"
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="499"
                className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="prod-compare" className="block text-xs font-semibold text-[#241426]">
                Compare-at MRP (₹)
              </label>
              <input
                id="prod-compare"
                type="number"
                value={compareAtPrice}
                onChange={(e) => setCompareAtPrice(e.target.value)}
                placeholder="699"
                className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="prod-sku" className="block text-xs font-semibold text-[#241426]">
                SKU Code
              </label>
              <input
                id="prod-sku"
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="Auto-generated if empty"
                className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 font-mono text-sm"
              />
            </div>
          </div>

          {/* Weight / Size / Dimension Variants Editor */}
          <div className="rounded-xl border border-[#ECE0E9] bg-[#FCF8FA] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#241426]">
                  Size / Weight / Dimension Variants ({variants.length})
                </h3>
                <p className="text-xs text-[#6B576D]">
                  Offer multiple weights, sizes, or dimensions under one product with separate
                  prices.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setVariants((prev) => [
                    ...prev,
                    {
                      id: `var-${Date.now()}-${prev.length + 1}`,
                      optionType: 'Size',
                      label: '',
                      price: Number(price) || 0,
                      inStock: true,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#6A1B6D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#561359]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Option</span>
              </button>
            </div>

            {variants.length > 0 && (
              <div className="space-y-2.5">
                {variants.map((variant, idx) => (
                  <div
                    key={variant.id}
                    className="grid gap-2 rounded-lg border border-[#E0D2DE] bg-white p-3 sm:grid-cols-12 sm:items-end"
                  >
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold uppercase text-[#6B576D]">
                        Type
                      </label>
                      <select
                        value={variant.optionType || 'Size'}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((v, i) =>
                              i === idx ? { ...v, optionType: e.target.value } : v
                            )
                          )
                        }
                        className="mt-0.5 h-9 w-full rounded border border-[#D8C6D6] bg-white px-2 text-xs"
                      >
                        <option value="Size">Size</option>
                        <option value="Weight">Weight</option>
                        <option value="Dimension">Dimension</option>
                        <option value="Pack">Pack</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-semibold uppercase text-[#6B576D]">
                        Label *
                      </label>
                      <input
                        type="text"
                        value={variant.label}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((v, i) => (i === idx ? { ...v, label: e.target.value } : v))
                          )
                        }
                        placeholder="e.g. 1 kg Studio"
                        className="mt-0.5 h-9 w-full rounded border border-[#D8C6D6] px-2.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold uppercase text-[#6B576D]">
                        Price ₹ *
                      </label>
                      <input
                        type="number"
                        value={variant.price || ''}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((v, i) =>
                              i === idx ? { ...v, price: Number(e.target.value) } : v
                            )
                          )
                        }
                        placeholder="1299"
                        className="mt-0.5 h-9 w-full rounded border border-[#D8C6D6] px-2 text-xs tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold uppercase text-[#6B576D]">
                        MRP ₹
                      </label>
                      <input
                        type="number"
                        value={variant.compareAtPrice || ''}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((v, i) =>
                              i === idx
                                ? {
                                    ...v,
                                    compareAtPrice: e.target.value
                                      ? Number(e.target.value)
                                      : undefined,
                                  }
                                : v
                            )
                          )
                        }
                        placeholder="1599"
                        className="mt-0.5 h-9 w-full rounded border border-[#D8C6D6] px-2 text-xs tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-center gap-2">
                      <label className="inline-flex items-center gap-1 text-[11px] font-medium text-[#241426]">
                        <input
                          type="checkbox"
                          checked={variant.inStock !== false}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((v, i) =>
                                i === idx ? { ...v, inStock: e.target.checked } : v
                              )
                            )
                          }
                          className="h-3.5 w-3.5 accent-[#6A1B6D]"
                        />
                        In Stock
                      </label>
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove option ${idx + 1}`}
                        className="rounded p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="prod-desc" className="block text-xs font-semibold text-[#241426]">
              Product Story &amp; Description *
            </label>
            <textarea
              id="prod-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the craftsmanship, flowers/pigments used, and gifting appeal..."
              className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="prod-highlights" className="block text-xs font-semibold text-[#241426]">
              Key Highlights (1 per line)
            </label>
            <textarea
              id="prod-highlights"
              rows={2}
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
              placeholder="UV-resistant non-yellowing epoxy&#10;Includes gift-ready box"
              className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-3 text-sm"
            />
          </div>

          {/* 4-5 Image Gallery Manager */}
          <div className="rounded-xl border border-[#ECE0E9] bg-[#FCF8FA] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#241426]">
                  Product Gallery Images ({images.length}/5)
                </h3>
                <p className="text-xs text-[#6B576D]">
                  Upload up to 5 angles (main photo, macro finish, scale, packaging, care card).
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#6A1B6D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#561359]">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploading ? 'Uploading...' : 'Upload Photos'}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={uploading || images.length >= 5}
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {images.map((imgUrl, idx) => (
                <div
                  key={`${imgUrl}-${idx}`}
                  className="overflow-hidden rounded-lg border border-[#D8C6D6] bg-white"
                >
                  <div className="aspect-[4/3] bg-[#F9F3F7]">
                    <img
                      src={imgUrl}
                      alt={`Product preview ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between px-1.5 py-1 text-[11px]">
                    <span className="font-mono font-semibold text-[#6A1B6D]">
                      {idx === 0 ? 'Main' : `#${idx + 1}`}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => moveImage(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move image left"
                        className="rounded p-1 text-[#5E4B60] hover:bg-[#FCF8FA] disabled:opacity-30"
                      >
                        <ArrowLeft className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImage(idx, 1)}
                        disabled={idx === images.length - 1}
                        aria-label="Move image right"
                        className="rounded p-1 text-[#5E4B60] hover:bg-[#FCF8FA] disabled:opacity-30"
                      >
                        <ArrowRight className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove image"
                        className="rounded p-1 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {images.length < 5 && (
              <div className="mt-3 space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="Or paste image URL / path..."
                    className="h-9 flex-1 rounded-lg border border-[#D8C6D6] bg-white px-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddUrl}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#6A1B6D] bg-white px-3 text-xs font-semibold text-[#6A1B6D]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add URL
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5E4B60]">
                    <ImagePlus className="h-3 w-3" /> Quick add studio image:
                  </span>
                  {PRESET_STUDIO_IMAGES.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setImages((prev) =>
                          prev.length < 5 ? [...prev, preset.url] : prev
                        )
                      }
                      className="rounded border border-[#D8C6D6] bg-white px-2 py-0.5 text-[11px] text-[#4B394D] hover:border-[#6A1B6D] hover:text-[#6A1B6D]"
                    >
                      + {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Specifications */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="spec-dim" className="block text-xs font-semibold text-[#241426]">
                Dimensions
              </label>
              <input
                id="spec-dim"
                type="text"
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#D8C6D6] px-3 text-xs"
              />
            </div>
            <div>
              <label htmlFor="spec-wt" className="block text-xs font-semibold text-[#241426]">
                Weight
              </label>
              <input
                id="spec-wt"
                type="text"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#D8C6D6] px-3 text-xs"
              />
            </div>
            <div>
              <label htmlFor="spec-mat" className="block text-xs font-semibold text-[#241426]">
                Material Used
              </label>
              <input
                id="spec-mat"
                type="text"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#D8C6D6] px-3 text-xs"
              />
            </div>
            <div>
              <label htmlFor="spec-col" className="block text-xs font-semibold text-[#241426]">
                Color Palette
              </label>
              <input
                id="spec-col"
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#D8C6D6] px-3 text-xs"
              />
            </div>
            <div>
              <label htmlFor="spec-fin" className="block text-xs font-semibold text-[#241426]">
                Finish Type
              </label>
              <input
                id="spec-fin"
                type="text"
                value={finish}
                onChange={(e) => setFinish(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#D8C6D6] px-3 text-xs"
              />
            </div>
            <div>
              <label htmlFor="spec-disp" className="block text-xs font-semibold text-[#241426]">
                Dispatch Note
              </label>
              <input
                id="spec-disp"
                type="text"
                value={dispatchNote}
                onChange={(e) => setDispatchNote(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#D8C6D6] px-3 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 border-t border-[#EFE3EB] pt-4 text-sm">
            <label className="inline-flex items-center gap-2 font-medium text-[#241426]">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(e) => setInStock(e.target.checked)}
                className="h-4 w-4 accent-[#6A1B6D]"
              />
              In Stock (Available for WhatsApp Order)
            </label>
            <label className="inline-flex items-center gap-2 font-medium text-[#241426]">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 accent-[#6A1B6D]"
              />
              Show on Homepage Featured Grid
            </label>
            <label className="inline-flex items-center gap-2 font-medium text-[#241426]">
              <input
                type="checkbox"
                checked={customizable}
                onChange={(e) => setCustomizable(e.target.checked)}
                className="h-4 w-4 accent-[#6A1B6D]"
              />
              Allow Customization Note
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#EFE3EB] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-lg border border-[#D8C6D6] px-5 text-sm font-semibold text-[#4B394D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-lg bg-[#6A1B6D] px-6 text-sm font-semibold text-white hover:bg-[#561359] disabled:opacity-60"
            >
              {saving ? 'Saving...' : product ? 'Save Changes' : 'Publish Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
