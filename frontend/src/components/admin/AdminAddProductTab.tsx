import { useState, type ChangeEvent, type DragEvent } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Upload, X, Plus, ArrowUp, ArrowDown, CheckCircle2 } from 'lucide-react';
import { api } from '../../api';

const productSchema = z.object({
  name: z.string().min(3, 'Product name must be at least 3 characters'),
  slug: z.string().optional(),
  brand: z.string().min(1, 'Brand is required'),
  category_id: z.string().min(1, 'Select a category'),
  short_description: z.string().max(300).optional(),
  description: z.string().optional(),
  mrp: z.number({ error: 'MRP is required' }).positive('MRP must be positive'),
  selling_price: z.number({ error: 'Selling price is required' }).positive('Selling price must be positive'),
  hsn_code: z.string().min(4, 'HSN/SAC must be 4-8 digits').max(12),
  gst_rate: z.enum(['0', '5', '12', '18', '28']),
  tax_inclusive: z.boolean(),
  sku: z.string().min(3, 'SKU is required'),
  initial_stock: z.number().int().min(0),
  low_stock_threshold: z.number().int().min(0),
  unit: z.enum(['PCS', 'KG', 'BOX', 'SET']),
  weight_kg: z.number().min(0).optional(),
  length_cm: z.number().min(0).optional(),
  width_cm: z.number().min(0).optional(),
  height_cm: z.number().min(0).optional(),
  status: z.enum(['ACTIVE', 'DRAFT', 'ARCHIVED']),
  is_featured: z.boolean(),
});

type ProductFormValues = z.infer<typeof productSchema>;

interface SpecRow {
  key: string;
  value: string;
}

interface PreviewFile {
  file: File;
  previewUrl: string;
}

export function AdminAddProductTab() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [images, setImages] = useState<PreviewFile[]>([]);
  const [specs, setSpecs] = useState<SpecRow[]>([
    { key: 'Warranty', value: '1 Year Manufacturer' },
    { key: 'Origin', value: 'India' },
  ]);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.listCategories().then((r) => r.data),
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      brand: 'BharatCore',
      gst_rate: '18',
      tax_inclusive: false,
      initial_stock: 25,
      low_stock_threshold: 5,
      unit: 'PCS',
      status: 'ACTIVE',
      is_featured: true,
    },
  });

  const mrp = Number(watch('mrp') || 0);
  const sellingPrice = Number(watch('selling_price') || 0);
  const discountPct = mrp > 0 && sellingPrice < mrp ? Math.round(((mrp - sellingPrice) / mrp) * 100) : 0;

  const createCatMutation = useMutation({
    mutationFn: (name: string) => api.createCategory({ name }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setValue('category_id', String(res.data.id));
      setNewCatName('');
      setCatModalOpen(false);
    },
  });

  function handleFileSelect(files: FileList | null) {
    if (!files) return;
    const incoming = Array.from(files).slice(0, Math.max(0, 6 - images.length));
    const mapped = incoming.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setImages((prev) => [...prev, ...mapped]);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    handleFileSelect(e.dataTransfer.files);
  }

  function moveImage(idx: number, dir: -1 | 1) {
    setImages((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  }

  function removeImage(idx: number) {
    setImages((prev) => {
      URL.revokeObjectURL(prev[idx].previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  }

  async function onSubmit(values: ProductFormValues) {
    setSubmitError(null);
    setSuccessMsg(null);
    try {
      const fd = new FormData();
      fd.append('name', values.name);
      if (values.slug) fd.append('slug', values.slug);
      fd.append('brand', values.brand);
      fd.append('category_id', values.category_id);
      if (values.short_description) fd.append('short_description', values.short_description);
      if (values.description) fd.append('description', values.description);
      fd.append('mrp', String(values.mrp));
      fd.append('selling_price', String(values.selling_price));
      fd.append('hsn_code', values.hsn_code);
      fd.append('gst_rate', values.gst_rate);
      fd.append('tax_inclusive', values.tax_inclusive ? '1' : '0');
      fd.append('sku', values.sku.toUpperCase());
      fd.append('initial_stock', String(values.initial_stock));
      fd.append('low_stock_threshold', String(values.low_stock_threshold));
      fd.append('unit', values.unit);
      if (values.weight_kg !== undefined) fd.append('weight_kg', String(values.weight_kg));
      fd.append(
        'dimensions_json',
        JSON.stringify({
          length: values.length_cm || 0,
          width: values.width_cm || 0,
          height: values.height_cm || 0,
        })
      );

      const attrs: Record<string, string> = {};
      specs.forEach((s) => {
        if (s.key.trim() && s.value.trim()) attrs[s.key.trim()] = s.value.trim();
      });
      fd.append('attributes_json', JSON.stringify(attrs));
      fd.append('status', values.status);
      fd.append('is_featured', values.is_featured ? '1' : '0');

      images.forEach((img) => fd.append('images[]', img.file));

      const created = await api.createProductFormData(fd);
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['billing-inventory'] });
      setSuccessMsg(`Created "${created.data.name}" (${created.data.sku}) and queued .NET inventory sync!`);
      setTimeout(() => navigate('/admin/products'), 1200);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to create product');
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Add Commercial Product</h1>
          <p className="text-sm text-slate-500">
            Creates product in PHP Storefront and syncs initial stock to .NET via n8n
          </p>
        </div>
      </div>

      {submitError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {submitError}
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          {successMsg}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Section 1: Basic Information */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">1. Basic Information</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Product Name *</label>
              <input
                {...register('name')}
                onChange={(e) => {
                  register('name').onChange(e);
                  const slug = e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/(^-|-$)/g, '');
                  setValue('slug', slug);
                }}
                placeholder="Apple Studio Display 27"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">URL Slug</label>
              <input
                {...register('slug')}
                placeholder="apple-studio-display-27"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Brand Name *</label>
              <input
                {...register('brand')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.brand && <p className="mt-1 text-xs text-rose-600">{errors.brand.message}</p>}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">Category *</label>
                <button
                  type="button"
                  onClick={() => setCatModalOpen(true)}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  + Quick Add Category
                </button>
              </div>
              <select
                {...register('category_id')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select category...</option>
                {(categoriesQuery.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.category_id && (
                <p className="mt-1 text-xs text-rose-600">{errors.category_id.message}</p>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Short Description (Card Summary)
            </label>
            <input
              {...register('short_description')}
              maxLength={300}
              placeholder="5K Retina reference monitor with studio-grade mics and Thunderbolt hub."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Full Description</label>
            <textarea
              {...register('description')}
              rows={3}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </section>

        {/* Section 2: Product Media */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">2. Product Media (Up to 6 Images)</h2>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center"
          >
            <Upload className="mb-2 h-6 w-6 text-indigo-500" />
            <p className="text-sm font-medium text-slate-700">
              Drag & drop product images here, or click to select
            </p>
            <p className="mt-1 text-xs text-slate-400">JPG, PNG, WEBP, SVG up to 5MB each (first image = Primary Thumbnail)</p>
            <label className="mt-3 cursor-pointer rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600">
              Browse Images
              <input
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={(e: ChangeEvent<HTMLInputElement>) => handleFileSelect(e.target.files)}
              />
            </label>
          </div>

          {images.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
              {images.map((img, idx) => (
                <div key={img.previewUrl} className="relative rounded-lg border border-slate-200 bg-slate-50 p-1.5">
                  <img src={img.previewUrl} alt="" className="h-24 w-full rounded object-cover" />
                  {idx === 0 && (
                    <span className="absolute left-2 top-2 rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      Primary
                    </span>
                  )}
                  <div className="mt-1.5 flex items-center justify-between">
                    <div className="flex gap-1">
                      <button type="button" onClick={() => moveImage(idx, -1)} className="rounded bg-white p-1 shadow-sm">
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button type="button" onClick={() => moveImage(idx, 1)} className="rounded bg-white p-1 shadow-sm">
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                    <button type="button" onClick={() => removeImage(idx)} className="rounded bg-rose-50 p-1 text-rose-600">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 3: Pricing & GST Compliance */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">3. Pricing & GST Compliance</h2>
            {discountPct > 0 && (
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                {discountPct}% Discount off MRP
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">MRP (₹) *</label>
              <input type="number" step="0.01" {...register('mrp', { valueAsNumber: true })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              {errors.mrp && <p className="mt-1 text-xs text-rose-600">{errors.mrp.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Selling Price (₹) *</label>
              <input type="number" step="0.01" {...register('selling_price', { valueAsNumber: true })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              {errors.selling_price && <p className="mt-1 text-xs text-rose-600">{errors.selling_price.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">HSN / SAC Code *</label>
              <input {...register('hsn_code')} placeholder="8471" className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
              {errors.hsn_code && <p className="mt-1 text-xs text-rose-600">{errors.hsn_code.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">GST Slab *</label>
              <select {...register('gst_rate')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="0">0% (Exempt)</option>
                <option value="5">5%</option>
                <option value="12">12%</option>
                <option value="18">18%</option>
                <option value="28">28%</option>
              </select>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
            <input type="checkbox" {...register('tax_inclusive')} className="rounded border-slate-300" />
            Selling Price is Inclusive of GST (auto-computes pre-tax base price for .NET GST engine)
          </label>
        </section>

        {/* Section 4: Inventory & Identifiers */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">4. Inventory & Identifiers</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Unique SKU *</label>
              <input {...register('sku')} placeholder="ELEC-LAP-001" className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase" />
              {errors.sku && <p className="mt-1 text-xs text-rose-600">{errors.sku.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Initial Stock (.NET Sync) *</label>
              <input type="number" {...register('initial_stock', { valueAsNumber: true })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Low Stock Alert Threshold</label>
              <input type="number" {...register('low_stock_threshold', { valueAsNumber: true })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Unit of Measure</label>
              <select {...register('unit')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="PCS">PCS</option>
                <option value="KG">KG</option>
                <option value="BOX">BOX</option>
                <option value="SET">SET</option>
              </select>
            </div>
          </div>
        </section>

        {/* Section 5: Shipping & Dynamic Specifications */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">5. Shipping & Technical Specifications</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Weight (kg)</label>
              <input type="number" step="0.01" {...register('weight_kg', { setValueAs: (v) => (v === '' ? undefined : Number(v)) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Length (cm)</label>
              <input type="number" {...register('length_cm', { setValueAs: (v) => (v === '' ? undefined : Number(v)) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Width (cm)</label>
              <input type="number" {...register('width_cm', { setValueAs: (v) => (v === '' ? undefined : Number(v)) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Height (cm)</label>
              <input type="number" {...register('height_cm', { setValueAs: (v) => (v === '' ? undefined : Number(v)) })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Specifications (Key – Value Pairs)</span>
              <button
                type="button"
                onClick={() => setSpecs((prev) => [...prev, { key: '', value: '' }])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Row
              </button>
            </div>
            <div className="space-y-2">
              {specs.map((row, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    value={row.key}
                    onChange={(e) =>
                      setSpecs((prev) => prev.map((s, i) => (i === idx ? { ...s, key: e.target.value } : s)))
                    }
                    placeholder="e.g. Color"
                    className="w-1/3 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <input
                    value={row.value}
                    onChange={(e) =>
                      setSpecs((prev) => prev.map((s, i) => (i === idx ? { ...s, value: e.target.value } : s)))
                    }
                    placeholder="e.g. Matte Black"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-lg border border-slate-200 px-2 text-slate-500 hover:text-rose-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 6: Publishing */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Visibility Status</label>
              <select {...register('status')} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="ACTIVE">ACTIVE (Published)</option>
                <option value="DRAFT">DRAFT</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>
            <label className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-slate-700">
              <input type="checkbox" {...register('is_featured')} className="rounded border-slate-300" />
              Mark as Featured Product
            </label>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
          >
            {isSubmitting ? 'Publishing & Syncing...' : 'Save & Publish Product'}
          </button>
        </section>
      </form>

      {/* Inline Quick Add Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Quick Add Category</h3>
            <input
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="e.g. Workstations & Laptops"
              className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!newCatName.trim() || createCatMutation.isPending}
                onClick={() => createCatMutation.mutate(newCatName.trim())}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Create Category
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
