'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, Archive, Boxes, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleDollarSign, FolderTree, History, Image as ImageIcon, Link,
  Loader2, Pencil, Plus, RefreshCw, Ruler, Search, ShoppingCart,
  Trash2, Upload, X,
} from 'lucide-react';
import { apiClient } from '@/app/lib/apiClient';
import { getStoredLocale, localizeSystemTaxGroup, useI18n } from '@/app/lib/i18n';
import { FeatureGate } from '@/app/components/FeatureGate';
import {
  CartItem,
  CartResolvedPrice,
  CartUnit,
  CheckoutData,
  OrderCartDrawer,
} from '@/app/components/OrderCartDrawer';
import { ProductImportSection } from '@/app/components/ProductImportSection';

type Status = 'ACTIVE' | 'INACTIVE';

interface ProductImageResponse {
  id: number;
  productId: number;
  imageUrl: string;
  isPrimary: boolean;
  createdAt: string;
}

interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

interface Category {
  id: number;
  categoryCode: string;
  categoryName: string;
  description?: string;
  status: Status;
}

interface Product {
  id: number;
  productCode: string;
  productName: string;
  categoryId?: number;
  categoryName?: string;
  baseUnitId: number;
  baseUnitName?: string;
  quantityOnHand: number;
  defaultTaxActivityGroupId?: number;
  defaultTaxActivityGroupName?: string;
  imageUrl?: string;
  description?: string;
  status: Status;
}

interface ReferenceOption {
  id: number;
  code: string;
  name: string;
}

interface ProductUnit {
  id: number;
  productId: number;
  unitId: number;
  unitName: string;
  unitCode: string;
  conversionRate: number;
  baseUnit: boolean;
  status: Status;
}

interface ProductPrice {
  id: number;
  productUnitId: number;
  unitId: number;
  unitName: string;
  salePrice: number;
  ruleName: string;
  status: Status;
  effectiveFrom: string;
  effectiveTo?: string;
  changedBy?: number;
}

interface SalesOrderResponse {
  orderCode: string;
}

const EMPTY_CATEGORY = { categoryCode: '', categoryName: '', description: '', status: 'ACTIVE' as Status };
const EMPTY_PRODUCT = {
  productCode: '', productName: '', categoryId: '', quantityOnHand: '0', defaultTaxActivityGroupId: '',
  imageUrl: '', description: '', status: 'ACTIVE' as Status,
};

export default function ProductManagementPage() {
  const { locale, tx, intlLocale } = useI18n();
  const nextCartKey = useRef(1);
  const cartResolveTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const [tab, setTab] = useState<'products' | 'categories'>('products');
  const [products, setProducts] = useState<PageResponse<Product> | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [taxGroups, setTaxGroups] = useState<ReferenceOption[]>([]);
  const [units, setUnits] = useState<ReferenceOption[]>([]);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [categoryModal, setCategoryModal] = useState(false);
  const [productModal, setProductModal] = useState(false);
  const [unitModal, setUnitModal] = useState(false);
  const [priceModal, setPriceModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [unitProduct, setUnitProduct] = useState<Product | null>(null);
  const [productUnits, setProductUnits] = useState<ProductUnit[]>([]);
  const [editingProductUnit, setEditingProductUnit] = useState<ProductUnit | null>(null);
  const [unitForm, setUnitForm] = useState({ unitId: '', conversionRate: '1' });
  const [priceProduct, setPriceProduct] = useState<Product | null>(null);
  const [prices, setPrices] = useState<ProductPrice[]>([]);
  const [priceHistory, setPriceHistory] = useState<ProductPrice[]>([]);
  const [showPriceHistory, setShowPriceHistory] = useState(false);
  const [editingPrice, setEditingPrice] = useState<ProductPrice | null>(null);
  const [priceForm, setPriceForm] = useState({ productUnitId: '', salePrice: '', ruleName: '' });
  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [saving, setSaving] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Image Upload State
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [imageInputTab, setImageInputTab] = useState<'upload' | 'url'>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const [imageError, setImageError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const cartQuantity = useMemo(
    () => cartItems.reduce((sum, item) => sum + parseQuantity(item.quantity), 0),
    [cartItems],
  );

  const loadCategories = useCallback(async () => {
    const result = await apiClient.get<PageResponse<Category>>('/api/categories?size=100&sortBy=categoryName&direction=asc');
    setCategories(result.content);
  }, []);

  const loadReferences = useCallback(async () => {
    const [taxGroupResult, unitResult] = await Promise.all([
      apiClient.get<ReferenceOption[]>('/api/products/references/tax-activity-groups'),
      apiClient.get<ReferenceOption[]>('/api/products/references/units'),
    ]);
    setTaxGroups(taxGroupResult);
    setUnits(unitResult);
  }, []);

  const loadProducts = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), size: '10' });
    if (keyword.trim()) params.set('keyword', keyword.trim());
    if (status) params.set('status', status);
    if (categoryFilter) params.set('categoryId', categoryFilter);
    const result = await apiClient.get<PageResponse<Product>>(`/api/products?${params}`);
    setProducts(result);
  }, [categoryFilter, keyword, page, status]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      await Promise.all([loadProducts(), loadCategories(), loadReferences()]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : getStoredLocale() === 'en'
            ? 'Failed to load data'
            : 'Không thể tải dữ liệu',
      );
    } finally {
      setLoading(false);
    }
  }, [loadCategories, loadProducts, loadReferences]);

  useEffect(() => {
    // Data is loaded when filters or the current page change.
    void reload();
  }, [reload]);

  useEffect(() => {
    const handleProductUpdated = () => {
      void loadProducts();
    };
    const handleNotification = () => {
      void loadProducts();
    };
    const handleFocus = () => {
      if (document.visibilityState === 'visible') {
        void loadProducts();
      }
    };

    window.addEventListener('product-updated', handleProductUpdated);
    window.addEventListener('hbdt-notification', handleNotification);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);

    return () => {
      window.removeEventListener('product-updated', handleProductUpdated);
      window.removeEventListener('hbdt-notification', handleNotification);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [loadProducts]);

  useEffect(() => {
    const timers = cartResolveTimers.current;
    return () => Object.values(timers).forEach(clearTimeout);
  }, []);

  const notifyProductUpdated = () => {
    window.dispatchEvent(new CustomEvent('product-updated'));
  };

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2500);
  };

  const refreshProductsAfterImport = async (successCount: number) => {
    await loadProducts();
    notifyProductUpdated();
    showNotice(
      tx(
        `Đã cập nhật danh sách với ${successCount} sản phẩm vừa nhập`,
        `Updated list with ${successCount} imported products`,
      ),
    );
  };

  const openCategory = (category?: Category) => {
    setEditingCategory(category || null);
    setCategoryForm(category ? {
      categoryCode: category.categoryCode,
      categoryName: category.categoryName,
      description: category.description || '',
      status: category.status,
    } : EMPTY_CATEGORY);
    setCategoryModal(true);
  };

  const openProduct = (product?: Product) => {
    setEditingProduct(product || null);
    setProductForm(product ? {
      productCode: product.productCode,
      productName: product.productName,
      categoryId: product.categoryId ? String(product.categoryId) : '',
      quantityOnHand: String(product.quantityOnHand ?? 0),
      defaultTaxActivityGroupId: product.defaultTaxActivityGroupId ? String(product.defaultTaxActivityGroupId) : '',
      imageUrl: product.imageUrl || '',
      description: product.description || '',
      status: product.status,
    } : EMPTY_PRODUCT);
    setSelectedImageFile(null);
    setImagePreview(product?.imageUrl || '');
    setImageInputTab(product?.imageUrl ? 'url' : 'upload');
    setImageError('');
    setIsDragging(false);
    setProductModal(true);
  };

  const handleImageFileSelected = (file: File | null) => {
    if (!file) return;

    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!validTypes.includes(file.type)) {
      setImageError(
        tx(
          'Chỉ hỗ trợ tệp ảnh định dạng PNG, JPG, JPEG, WEBP hoặc GIF',
          'Only PNG, JPG, JPEG, WEBP, or GIF image files are supported',
        ),
      );
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setImageError(
        tx(
          'Dung lượng tệp ảnh không được vượt quá 5MB',
          'Image file size must not exceed 5MB',
        ),
      );
      return;
    }

    setImageError('');
    setSelectedImageFile(file);
    const objectUrl = URL.createObjectURL(file);
    setImagePreview(objectUrl);
    setProductForm((prev) => ({ ...prev, imageUrl: '' }));
  };

  const handleRemoveImage = () => {
    setSelectedImageFile(null);
    setImagePreview('');
    setProductForm((prev) => ({ ...prev, imageUrl: '' }));
    setImageError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleUrlChange = (url: string) => {
    setImageError('');
    setSelectedImageFile(null);
    setProductForm((prev) => ({ ...prev, imageUrl: url }));
    setImagePreview(url.trim());
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const saveCategory = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingCategory) {
        await apiClient.put(`/api/categories/${editingCategory.id}`, categoryForm);
      } else {
        await apiClient.post('/api/categories', categoryForm);
      }
      setCategoryModal(false);
      showNotice(
        editingCategory
          ? tx('Đã cập nhật danh mục', 'Category updated')
          : tx('Đã tạo danh mục', 'Category created'),
      );
      notifyProductUpdated();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể lưu danh mục', 'Failed to save category'));
    } finally {
      setSaving(false);
    }
  };

  const saveProduct = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setImageError('');

    const payload = {
      ...productForm,
      categoryId: productForm.categoryId ? Number(productForm.categoryId) : null,
      quantityOnHand: Number(productForm.quantityOnHand),
      defaultTaxActivityGroupId: productForm.defaultTaxActivityGroupId
        ? Number(productForm.defaultTaxActivityGroupId) : null,
      imageUrl: selectedImageFile ? '' : productForm.imageUrl.trim(),
    };

    try {
      let savedProduct: Product;
      if (editingProduct) {
        savedProduct = await apiClient.put<Product>(`/api/products/${editingProduct.id}`, payload);
      } else {
        savedProduct = await apiClient.post<Product>('/api/products', payload);
      }

      // If user selected a local image file to upload
      if (selectedImageFile && savedProduct?.id) {
        const formData = new FormData();
        formData.append('files', selectedImageFile);
        const uploadedImages = await apiClient.upload<ProductImageResponse[]>(
          `/api/products/${savedProduct.id}/images`,
          formData,
        );
        if (uploadedImages && uploadedImages.length > 0) {
          const firstImg = uploadedImages[0];
          if (!firstImg.isPrimary) {
            await apiClient.put(`/api/products/${savedProduct.id}/images/${firstImg.id}/primary`);
          }
        }
      }

      setProductModal(false);
      setSelectedImageFile(null);
      setImagePreview('');
      showNotice(
        editingProduct
          ? tx('Đã cập nhật sản phẩm', 'Product updated')
          : tx('Đã tạo sản phẩm thành công', 'Product created successfully'),
      );
      notifyProductUpdated();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể lưu sản phẩm', 'Failed to save product'));
    } finally {
      setSaving(false);
    }
  };

  const loadProductUnits = async (productId: number) => {
    setProductUnits(await apiClient.get<ProductUnit[]>(`/api/products/${productId}/units`));
  };

  const openUnits = async (product: Product) => {
    setUnitProduct(product);
    setEditingProductUnit(null);
    setUnitForm({ unitId: '', conversionRate: '1' });
    setUnitModal(true);
    setError('');
    try {
      await loadProductUnits(product.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể tải đơn vị tính', 'Failed to load units'));
    }
  };

  const editUnit = (productUnit: ProductUnit) => {
    setEditingProductUnit(productUnit);
    setUnitForm({ unitId: String(productUnit.unitId), conversionRate: String(productUnit.conversionRate) });
  };

  const saveUnit = async (event: FormEvent) => {
    event.preventDefault();
    if (!unitProduct) return;
    const conversionRate = Number(unitForm.conversionRate.replace(',', '.'));
    if (!Number.isFinite(conversionRate) || conversionRate <= 0) {
      setError(tx('Tỷ lệ quy đổi phải là số lớn hơn 0', 'Conversion rate must be a number greater than 0'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editingProductUnit) {
        await apiClient.put(`/api/products/${unitProduct.id}/units/${editingProductUnit.id}`, {
          conversionRate,
        });
      } else {
        await apiClient.post(`/api/products/${unitProduct.id}/units`, {
          unitId: Number(unitForm.unitId),
          conversionRate,
        });
      }
      setEditingProductUnit(null);
      setUnitForm({ unitId: '', conversionRate: '1' });
      await loadProductUnits(unitProduct.id);
      showNotice(
        editingProductUnit
          ? tx('Đã cập nhật tỷ lệ quy đổi', 'Conversion rate updated')
          : tx('Đã thêm đơn vị tính', 'Unit added'),
      );
      notifyProductUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể lưu đơn vị tính', 'Failed to save unit'));
    } finally {
      setSaving(false);
    }
  };

  const deactivateUnit = async (productUnitId: number) => {
    if (
      !unitProduct ||
      !window.confirm(
        tx(
          'Bạn chắc chắn muốn xóa đơn vị quy đổi này?',
          'Are you sure you want to delete this conversion unit?',
        ),
      )
    ) return;
    try {
      await apiClient.delete(`/api/products/${unitProduct.id}/units/${productUnitId}`);
      await loadProductUnits(unitProduct.id);
      showNotice(tx('Đã xóa đơn vị quy đổi', 'Conversion unit deleted'));
      notifyProductUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể xóa đơn vị tính', 'Failed to delete unit'));
    }
  };

  const loadPrices = async (productId: number) => {
    const [unitResult, priceResult] = await Promise.all([
      apiClient.get<ProductUnit[]>(`/api/products/${productId}/units`),
      apiClient.get<ProductPrice[]>(`/api/products/${productId}/prices`),
    ]);
    setProductUnits(unitResult);
    setPrices(priceResult);
  };

  const openPrices = async (product: Product) => {
    setPriceProduct(product);
    setEditingPrice(null);
    setPriceForm({ productUnitId: '', salePrice: '', ruleName: '' });
    setShowPriceHistory(false);
    setPriceHistory([]);
    setPriceModal(true);
    setError('');
    try {
      await loadPrices(product.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể tải bảng giá', 'Failed to load price list'));
    }
  };

  const editPrice = (price: ProductPrice) => {
    setEditingPrice(price);
    setPriceForm({
      productUnitId: String(price.productUnitId),
      salePrice: String(price.salePrice),
      ruleName: price.ruleName || '',
    });
  };

  const savePrice = async (event: FormEvent) => {
    event.preventDefault();
    if (!priceProduct) return;
    const salePrice = Number(priceForm.salePrice.replace(',', '.'));
    if (!Number.isFinite(salePrice) || salePrice < 0) {
      setError(tx('Đơn giá phải là số hợp lệ, không được âm', 'Unit price must be a valid non-negative number'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editingPrice) {
        await apiClient.put(`/api/products/${priceProduct.id}/prices/${editingPrice.id}`, {
          salePrice,
          ruleName: priceForm.ruleName,
        });
      } else {
        await apiClient.post(`/api/products/${priceProduct.id}/prices`, {
          productUnitId: Number(priceForm.productUnitId),
          salePrice,
          ruleName: priceForm.ruleName,
        });
      }
      setEditingPrice(null);
      setPriceForm({ productUnitId: '', salePrice: '', ruleName: '' });
      setPriceHistory([]);
      await loadPrices(priceProduct.id);
      showNotice(
        editingPrice
          ? tx('Đã cập nhật và lưu lịch sử giá', 'Price updated and history recorded')
          : tx('Đã thêm mức giá', 'Price added'),
      );
      notifyProductUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể lưu mức giá', 'Failed to save price'));
    } finally {
      setSaving(false);
    }
  };

  const deactivatePrice = async (priceId: number) => {
    if (
      !priceProduct ||
      !window.confirm(
        tx(
          'Bạn chắc chắn muốn ngừng áp dụng mức giá này?',
          'Are you sure you want to deactivate this price?',
        ),
      )
    ) return;
    try {
      await apiClient.delete(`/api/products/${priceProduct.id}/prices/${priceId}`);
      setPriceHistory([]);
      await loadPrices(priceProduct.id);
      showNotice(tx('Đã ngừng áp dụng mức giá', 'Price deactivated'));
      notifyProductUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể ngừng áp dụng mức giá', 'Failed to deactivate price'));
    }
  };

  const togglePriceHistory = async () => {
    if (!priceProduct) return;
    const nextValue = !showPriceHistory;
    setShowPriceHistory(nextValue);
    if (nextValue && !priceHistory.length) {
      try {
        setPriceHistory(await apiClient.get<ProductPrice[]>(`/api/products/${priceProduct.id}/prices/history`));
      } catch (err) {
        setError(err instanceof Error ? err.message : tx('Không thể tải lịch sử giá', 'Failed to load price history'));
      }
    }
  };

  const deactivate = async (kind: 'product' | 'category', id: number) => {
    const confirmMsg = kind === 'product'
      ? tx('Bạn chắc chắn muốn vô hiệu hóa sản phẩm này?', 'Are you sure you want to deactivate this product?')
      : tx('Bạn chắc chắn muốn vô hiệu hóa danh mục này?', 'Are you sure you want to deactivate this category?');
    if (!window.confirm(confirmMsg)) return;
    try {
      await apiClient.delete(`/api/${kind === 'product' ? 'products' : 'categories'}/${id}`);
      showNotice(tx('Đã vô hiệu hóa thành công', 'Deactivated successfully'));
      notifyProductUpdated();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể vô hiệu hóa', 'Failed to deactivate'));
    }
  };

  const patchCartItem = (key: number, patch: Partial<CartItem>) => {
    setCartItems((current) => current.map((item) => item.key === key ? { ...item, ...patch } : item));
  };

  const resolveCartItem = async (
    key: number,
    productId: number,
    unitId: number,
    quantity: string,
  ) => {
    const parsedQuantity = parseQuantity(quantity);
    if (!parsedQuantity) {
      patchCartItem(key, { resolving: false, resolved: undefined, error: tx('Số lượng phải lớn hơn 0', 'Quantity must be greater than 0') });
      return;
    }

    patchCartItem(key, { resolving: true, resolved: undefined, error: undefined });
    try {
      const resolved = await apiClient.post<CartResolvedPrice>('/api/product-prices/resolve', {
        productId,
        unitId,
        quantity: parsedQuantity,
      });
      setCartItems((current) => current.map((item) => {
        const unchanged = item.key === key
          && item.productId === productId
          && item.unitId === unitId
          && item.quantity === quantity;
        return unchanged ? { ...item, resolving: false, resolved, error: undefined } : item;
      }));
    } catch (err) {
      setCartItems((current) => current.map((item) => {
        const unchanged = item.key === key
          && item.productId === productId
          && item.unitId === unitId
          && item.quantity === quantity;
        return unchanged ? {
          ...item,
          resolving: false,
          resolved: undefined,
          error: err instanceof Error ? err.message : tx('Không thể tính giá', 'Failed to resolve price'),
        } : item;
      }));
    }
  };

  const scheduleCartResolve = (
    key: number,
    productId: number,
    unitId: number,
    quantity: string,
  ) => {
    clearTimeout(cartResolveTimers.current[key]);
    cartResolveTimers.current[key] = setTimeout(
      () => void resolveCartItem(key, productId, unitId, quantity),
      300,
    );
  };

  const maximumCartQuantity = (item: CartItem, unitId: number) => {
    const selectedUnit = item.units.find((unit) => unit.unitId === unitId);
    const selectedRate = Number(selectedUnit?.conversionRate || 0);
    if (selectedRate <= 0) return 0;

    const usedByOtherLines = cartItems
      .filter((candidate) => candidate.productId === item.productId && candidate.key !== item.key)
      .reduce((total, candidate) => {
        const candidateUnit = candidate.units.find((unit) => unit.unitId === candidate.unitId);
        return total + parseQuantity(candidate.quantity) * Number(candidateUnit?.conversionRate || 0);
      }, 0);
    const remainingBaseQuantity = Math.max(0, Number(item.quantityOnHand || 0) - usedByOtherLines);
    const maximum = remainingBaseQuantity / selectedRate;
    return allowsFractionalQuantity(selectedUnit?.unitCode)
      ? roundDown3(maximum)
      : Math.floor(maximum);
  };

  const changeCartQuantity = (key: number, quantity: string) => {
    const item = cartItems.find((candidate) => candidate.key === key);
    if (!item) return;
    const selectedUnit = item.units.find((unit) => unit.unitId === item.unitId);
    const normalizedQuantity = normalizeQuantityInput(
      quantity,
      allowsFractionalQuantity(selectedUnit?.unitCode),
    );
    if (normalizedQuantity === null) return;
    const maximum = maximumCartQuantity(item, item.unitId);
    if (parseQuantity(normalizedQuantity) > maximum) {
      const unitName = item.units.find((unit) => unit.unitId === item.unitId)?.unitName || tx('đơn vị', 'unit');
      patchCartItem(key, {
        stockWarning: tx(
          `Chỉ còn tối đa ${formatQuantity(maximum, intlLocale)} ${unitName} trong kho`,
          `Only up to ${formatQuantity(maximum, intlLocale)} ${unitName} remaining in stock`,
        ),
      });
      return;
    }
    patchCartItem(key, { quantity: normalizedQuantity, resolving: true, resolved: undefined, error: undefined, stockWarning: undefined });
    scheduleCartResolve(key, item.productId, item.unitId, normalizedQuantity);
  };

  const addProductToCart = async (product: Product) => {
    if (product.status !== 'ACTIVE') return;
    setError('');
    if (Number(product.quantityOnHand || 0) < 0.001) {
      setError(tx(`Sản phẩm ${product.productName} đã hết tồn kho`, `Product ${product.productName} is out of stock`));
      return;
    }
    setCartOpen(true);

    const existingBaseItem = cartItems.find(
      (item) => item.productId === product.id && item.unitId === product.baseUnitId,
    );
    if (existingBaseItem) {
      const nextQuantity = String(Math.round((parseQuantity(existingBaseItem.quantity) + 1) * 1000) / 1000);
      changeCartQuantity(existingBaseItem.key, nextQuantity);
      return;
    }

    try {
      const configuredUnits = await apiClient.get<CartUnit[]>(`/api/products/${product.id}/units`);
      const preferredUnit = configuredUnits.find((unit) => unit.unitId === product.baseUnitId)
        || configuredUnits.find((unit) => unit.baseUnit)
        || configuredUnits[0];
      if (!preferredUnit) throw new Error(tx('Sản phẩm chưa được cấu hình đơn vị tính', 'Product has no units configured'));

      const key = nextCartKey.current++;
      const availableInPreferredUnit = Number(product.quantityOnHand || 0)
        / Number(preferredUnit.conversionRate || 1);
      const preferredAllowsFraction = allowsFractionalQuantity(preferredUnit.unitCode);
      if (!preferredAllowsFraction && Math.floor(availableInPreferredUnit) < 1) {
        throw new Error(
          tx(
            `Sản phẩm ${product.productName} không đủ 1 ${preferredUnit.unitName}`,
            `Product ${product.productName} does not have at least 1 ${preferredUnit.unitName} in stock`,
          ),
        );
      }
      const initialQuantity = preferredAllowsFraction
        ? formatQuantityInput(Math.min(1, availableInPreferredUnit))
        : '1';
      const item: CartItem = {
        key,
        productId: product.id,
        productCode: product.productCode,
        productName: product.productName,
        imageUrl: product.imageUrl,
        baseUnitName: product.baseUnitName,
        quantityOnHand: product.quantityOnHand,
        unitId: preferredUnit.unitId,
        quantity: initialQuantity,
        units: configuredUnits,
        resolving: true,
      };
      setCartItems((current) => [...current, item]);
      void resolveCartItem(key, product.id, preferredUnit.unitId, initialQuantity);
    } catch (err) {
      setCartOpen(false);
      setError(err instanceof Error ? err.message : tx('Không thể thêm sản phẩm vào đơn', 'Failed to add product to order'));
    }
  };

  const changeCartUnit = (key: number, unitId: number) => {
    const item = cartItems.find((candidate) => candidate.key === key);
    if (!item) return;
    const maximum = maximumCartQuantity(item, unitId);
    const currentQuantity = parseQuantity(item.quantity);
    const selectedUnit = item.units.find((unit) => unit.unitId === unitId);
    const allowsFraction = allowsFractionalQuantity(selectedUnit?.unitCode);
    const normalizedCurrent = allowsFraction ? currentQuantity : Math.max(1, Math.floor(currentQuantity));
    const nextQuantity = normalizedCurrent > maximum
      ? formatQuantityInput(maximum)
      : String(normalizedCurrent);
    const unitName = selectedUnit?.unitName || tx('đơn vị', 'unit');
    if (maximum <= 0) {
      patchCartItem(key, {
        unitId,
        quantity: '',
        resolving: false,
        resolved: undefined,
        error: tx('Không đủ tồn kho cho đơn vị đã chọn', 'Insufficient stock for the selected unit'),
        stockWarning: undefined,
      });
      return;
    }
    patchCartItem(key, {
      unitId,
      quantity: nextQuantity,
      resolving: true,
      resolved: undefined,
      error: undefined,
      stockWarning: currentQuantity > maximum
        ? tx(
            `Số lượng đã được điều chỉnh còn ${formatQuantity(maximum, intlLocale)} ${unitName}`,
            `Quantity adjusted to ${formatQuantity(maximum, intlLocale)} ${unitName}`,
          )
        : undefined,
    });
    scheduleCartResolve(key, item.productId, unitId, nextQuantity);
  };

  const removeCartItem = (key: number) => {
    clearTimeout(cartResolveTimers.current[key]);
    setCartItems((current) => current.filter((item) => item.key !== key));
  };

  const clearCart = () => {
    Object.values(cartResolveTimers.current).forEach(clearTimeout);
    cartResolveTimers.current = {};
    setCartItems([]);
  };

  const checkoutCart = async (data: CheckoutData) => {
    const result = await apiClient.post<SalesOrderResponse>('/api/sales-orders', {
      orderCode: data.orderCode,
      source: data.source,
      paidAmount: data.paidAmount,
      customerId: data.customerId,
      note: data.note,
      items: cartItems.map((item) => ({
        productId: item.productId,
        unitId: item.unitId,
        quantity: parseQuantity(item.quantity),
      })),
    });
    await loadProducts();
    return { orderCode: result.orderCode };
  };

  const visibleCategories = categories.filter((item) => {
    const matchesKeyword = !keyword.trim() || `${item.categoryCode} ${item.categoryName}`.toLowerCase().includes(keyword.toLowerCase());
    return matchesKeyword && (!status || item.status === status);
  });

  return (
    <FeatureGate feature="PRODUCT_MANAGEMENT" fallback="locked">
      <div className="min-h-screen bg-slate-100/70 p-4 sm:p-8 lg:p-10 select-none" style={{ cursor: 'default' }}>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Page Title Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight select-none" style={{ userSelect: 'none' }}>
              {tx('Sản phẩm & Danh mục', 'Products & Categories')}
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1 select-none" style={{ userSelect: 'none' }}>
              {tx('Quản lý danh mục hàng hóa riêng của hộ kinh doanh', 'Manage your household business product catalog')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
            <span className="px-3 py-1 bg-slate-100 border border-slate-200 rounded-full text-xs font-bold text-slate-700">
              {tx('Sản phẩm', 'Products')}
            </span>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-800 shadow-2xs hover:bg-slate-50 hover:border-slate-300 transition cursor-pointer"
              title={tx('Xem đơn hàng đang tạo', 'View current order')}
            >
              <ShoppingCart className="h-4 w-4 text-emerald-600" />
              <span>{tx('Đơn hàng', 'Order')}</span>
              <span className="inline-flex items-center justify-center min-w-5 h-5 rounded-full bg-emerald-600 px-1.5 text-center text-xs font-bold text-white">
                {formatQuantity(cartQuantity, intlLocale)}
              </span>
            </button>
            {tab === 'products' && (
              <ProductImportSection onImportSuccess={refreshProductsAfterImport} />
            )}
            <button
              onClick={() => tab === 'products' ? openProduct() : openCategory()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-slate-800 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" /> {tab === 'products' ? tx('Thêm sản phẩm', 'Add Product') : tx('Thêm danh mục', 'Add Category')}
            </button>
          </div>
        </div>

        {(error || notice) && (
          <div className={`rounded-xl border px-4 py-3 text-sm font-semibold ${error ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
            {error || notice}
          </div>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
          <div className="flex border-b border-slate-200 bg-slate-50/70 p-2">
            <TabButton active={tab === 'products'} onClick={() => setTab('products')} icon={<Boxes className="h-4 w-4" />} label={tx('Sản phẩm', 'Products')} />
            <TabButton active={tab === 'categories'} onClick={() => setTab('categories')} icon={<FolderTree className="h-4 w-4" />} label={tx('Danh mục', 'Categories')} />
          </div>

          <div className="grid gap-3 border-b border-slate-200 p-4 md:grid-cols-[1fr_180px_220px_auto]">
            <label className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input value={keyword} onChange={(e) => { setKeyword(e.target.value); setPage(0); }} placeholder={tx('Tìm theo mã hoặc tên...', 'Search by code or name...')} className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-slate-500" />
            </label>
            <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none">
              <option value="">{tx('Tất cả trạng thái', 'All statuses')}</option><option value="ACTIVE">{tx('Đang hoạt động', 'Active')}</option><option value="INACTIVE">{tx('Ngừng sử dụng', 'Inactive')}</option>
            </select>
            {tab === 'products' ? (
              <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(0); }} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none">
                <option value="">{tx('Tất cả danh mục', 'All categories')}</option>
                {categories.map((item) => <option key={item.id} value={item.id}>{item.categoryName}</option>)}
              </select>
            ) : <div />}
            <button onClick={() => void reload()} className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50" title={tx('Tải lại', 'Refresh')}><RefreshCw className="h-4 w-4" /></button>
          </div>

          {loading ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500"><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> {tx('Đang tải...', 'Loading...')}</div>
          ) : tab === 'products' ? (
            <ProductTable items={products?.content || []} onAddToOrder={(item) => void addProductToCart(item)} onEdit={openProduct} onUnits={(item) => void openUnits(item)} onPrices={(item) => void openPrices(item)} onDeactivate={(id) => void deactivate('product', id)} />
          ) : (
            <CategoryTable items={visibleCategories} onEdit={openCategory} onDeactivate={(id) => void deactivate('category', id)} />
          )}

          {tab === 'products' && products && products.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-4 text-sm text-slate-500">
              <span>{products.totalElements} {tx('sản phẩm', 'products')}</span>
              <div className="flex items-center gap-2">
                <button disabled={products.first} onClick={() => setPage((value) => Math.max(0, value - 1))} aria-label={tx('Trang trước', 'Previous page')} className="rounded-lg border p-2 disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
                <span>{tx(`Trang ${products.page + 1}/${products.totalPages}`, `Page ${products.page + 1}/${products.totalPages}`)}</span>
                <button disabled={products.last} onClick={() => setPage((value) => value + 1)} aria-label={tx('Trang sau', 'Next page')} className="rounded-lg border p-2 disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>
          )}
        </section>
      </div>

      {categoryModal && (
        <Modal title={editingCategory ? tx('Cập nhật danh mục', 'Update Category') : tx('Thêm danh mục', 'Add Category')} onClose={() => setCategoryModal(false)}>
          <form onSubmit={saveCategory} className="space-y-4">
            <FormField label={tx('Mã danh mục', 'Category Code')}><input required maxLength={30} value={categoryForm.categoryCode} onChange={(e) => setCategoryForm({ ...categoryForm, categoryCode: e.target.value })} className="form-input" /></FormField>
            <FormField label={tx('Tên danh mục', 'Category Name')}><input required maxLength={150} value={categoryForm.categoryName} onChange={(e) => setCategoryForm({ ...categoryForm, categoryName: e.target.value })} className="form-input" /></FormField>
            <FormField label={tx('Mô tả', 'Description')}><textarea maxLength={500} rows={3} value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} className="form-input" /></FormField>
            <FormField label={tx('Trạng thái', 'Status')}><StatusSelect value={categoryForm.status} onChange={(value) => setCategoryForm({ ...categoryForm, status: value })} /></FormField>
            <SubmitButton saving={saving} />
          </form>
        </Modal>
      )}

      {productModal && (
        <Modal title={editingProduct ? tx('Cập nhật sản phẩm', 'Update Product') : tx('Thêm sản phẩm', 'Add Product')} onClose={() => setProductModal(false)}>
          <form onSubmit={saveProduct} className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
            <FormField label={tx('Mã sản phẩm', 'Product Code')}><input required maxLength={50} value={productForm.productCode} onChange={(e) => setProductForm({ ...productForm, productCode: e.target.value })} className="form-input" /></FormField>
            <FormField label={tx('Tên sản phẩm', 'Product Name')}><input required maxLength={255} value={productForm.productName} onChange={(e) => setProductForm({ ...productForm, productName: e.target.value })} className="form-input" /></FormField>
            <FormField label={tx('Danh mục', 'Category')}><SelectControl value={productForm.categoryId} onChange={(value) => setProductForm({ ...productForm, categoryId: value })}><option value="">{tx('Chưa phân loại', 'Uncategorized')}</option>{categories.filter((c) => c.status === 'ACTIVE').map((c) => <option key={c.id} value={c.id}>{c.categoryName}</option>)}</SelectControl></FormField>
            <FormField label={editingProduct ? tx('Số lượng tồn kho', 'Stock On Hand') : tx('Số lượng ban đầu', 'Initial Quantity')} hint={tx('Chỉ nhập số nguyên, tối đa 15 chữ số', 'Whole numbers only, up to 15 digits')}><div className="relative"><input required inputMode="numeric" type="text" pattern="\d+" maxLength={15} value={productForm.quantityOnHand} onChange={(e) => { if (/^\d{0,15}$/.test(e.target.value)) setProductForm({ ...productForm, quantityOnHand: e.target.value }); }} className="form-input pr-24" /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm font-semibold text-slate-400">{editingProduct?.baseUnitName || tx('Sản phẩm', 'Items')}</span></div></FormField>
            <FormField label={tx('Nhóm hoạt động tính thuế', 'Tax Activity Group')}><SelectControl value={productForm.defaultTaxActivityGroupId} onChange={(value) => setProductForm({ ...productForm, defaultTaxActivityGroupId: value })}><option value="">{tx('Không chọn', 'None')}</option>{taxGroups.map((g) => <option key={g.id} value={g.id}>{localizeSystemTaxGroup(g.name, g.code, locale)}</option>)}</SelectControl></FormField>
            <FormField label={tx('Trạng thái', 'Status')}><StatusSelect value={productForm.status} onChange={(value) => setProductForm({ ...productForm, status: value })} /></FormField>

            {/* PRODUCT IMAGE SECTION */}
            <div className="sm:col-span-2 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-500">
                  {tx('Hình ảnh sản phẩm', 'Product Image')}
                </span>
                {/* Switcher Tab */}
                <div className="flex items-center rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setImageInputTab('upload')}
                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
                      imageInputTab === 'upload'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {tx('Tải tệp ảnh', 'Upload Image')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageInputTab('url')}
                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
                      imageInputTab === 'url'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Link className="h-3.5 w-3.5" />
                    {tx('Dán URL ảnh', 'Paste Image URL')}
                  </button>
                </div>
              </div>

              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                onChange={(e) => handleImageFileSelected(e.target.files?.[0] || null)}
                className="hidden"
              />

              {imageError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{imageError}</span>
                </div>
              )}

              {imagePreview ? (
                /* PREVIEW CARD */
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition">
                  <div className="relative group">
                    <img
                      src={imagePreview}
                      alt={tx('Xem trước ảnh sản phẩm', 'Product image preview')}
                      className="h-28 w-28 rounded-xl border border-slate-200 bg-white object-cover shadow-xs"
                      onError={() => {
                        setImageError(
                          tx(
                            'Không thể tải hình ảnh từ đường dẫn này. Vui lòng kiểm tra lại URL.',
                            'Unable to load image from this URL. Please check the link.',
                          ),
                        );
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-rose-600 text-white shadow-md hover:bg-rose-700 hover:scale-110 active:scale-95 transition-transform"
                      title={tx('Xóa ảnh này', 'Remove this image')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex-1 space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200/60">
                        <Check className="h-3 w-3" />
                        {selectedImageFile
                          ? tx('Tệp ảnh sẵn sàng tải lên', 'Image file ready to upload')
                          : tx('Đường dẫn ảnh trực tuyến', 'Online image URL')}
                      </span>
                    </div>
                    {selectedImageFile ? (
                      <p className="text-xs text-slate-700 font-medium truncate">
                        {selectedImageFile.name} ({(selectedImageFile.size / 1024).toFixed(1)} KB)
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 font-mono truncate">
                        {imagePreview}
                      </p>
                    )}
                    <p className="text-xs text-slate-400">
                      {tx(
                        'Hình ảnh sẽ hiển thị làm ảnh đại diện trên danh mục và hóa đơn bán hàng.',
                        'This image will be displayed as the thumbnail in the catalog and sales invoices.',
                      )}
                    </p>

                    <div className="pt-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (imageInputTab === 'upload') {
                            fileInputRef.current?.click();
                          } else {
                            setImageInputTab('upload');
                            fileInputRef.current?.click();
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                      >
                        <Upload className="h-3.5 w-3.5 text-slate-500" />
                        {tx('Đổi ảnh khác', 'Change Image')}
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveImage}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {tx('Gỡ ảnh', 'Remove')}
                      </button>
                    </div>
                  </div>
                </div>
              ) : imageInputTab === 'upload' ? (
                /* DRAG & DROP ZONE */
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleImageFileSelected(file);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`group relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-all ${
                    isDragging
                      ? 'border-slate-950 bg-slate-100 scale-[0.99]'
                      : 'border-slate-300 hover:border-slate-400 bg-slate-50/50 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-slate-200 shadow-2xs group-hover:scale-105 transition-transform">
                    <ImageIcon className="h-6 w-6 text-slate-500 group-hover:text-slate-900 transition-colors" />
                  </div>
                  <p className="mt-3 text-xs sm:text-sm font-bold text-slate-800">
                    {tx('Kéo & thả ảnh vào đây, hoặc', 'Drag & drop an image here, or')}{' '}
                    <span className="text-slate-950 underline underline-offset-2">
                      {tx('chọn tệp từ máy tính', 'browse from computer')}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {tx('PNG, JPG, JPEG, WEBP hoặc GIF (Dung lượng tối đa 5MB)', 'PNG, JPG, JPEG, WEBP, or GIF (Max 5MB)')}
                  </p>
                </div>
              ) : (
                /* URL INPUT */
                <div className="space-y-2">
                  <div className="relative">
                    <Link className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      maxLength={500}
                      type="url"
                      placeholder={tx('https://example.com/hinh-anh-san-pham.jpg', 'https://example.com/product-image.jpg')}
                      value={productForm.imageUrl}
                      onChange={(e) => handleUrlChange(e.target.value)}
                      className="form-input pl-10"
                    />
                  </div>
                  <p className="text-xs text-slate-400">
                    {tx(
                      'Dán đường dẫn trực tiếp đến ảnh sản phẩm (bắt đầu bằng https:// hoặc http://).',
                      'Paste a direct link to the product image (starting with https:// or http://).',
                    )}
                  </p>
                </div>
              )}
            </div>

            <div className="sm:col-span-2"><FormField label={tx('Mô tả', 'Description')}><textarea rows={3} value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} className="form-input" /></FormField></div>
            <div className="sm:col-span-2">
              <button
                disabled={saving}
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50 transition"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {saving ? tx('Đang lưu sản phẩm & ảnh...', 'Saving product & image...') : tx('Lưu thay đổi', 'Save Changes')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {unitModal && unitProduct && (
        <Modal title={tx(`Đơn vị tính — ${unitProduct.productName}`, `Units — ${unitProduct.productName}`)} onClose={() => setUnitModal(false)}>
          <div className="space-y-5">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              {tx('Đơn vị chuẩn:', 'Base unit:')} <strong>{unitProduct.baseUnitName}</strong>.{' '}
              {tx('Mọi tồn kho đều được tự động quy đổi về đơn vị này.', 'All inventory quantities are automatically converted to this unit.')}
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-400"><tr><th className="px-4 py-3">{tx('Đơn vị', 'Unit')}</th><th className="px-4 py-3">{tx('Quy đổi', 'Conversion')}</th><th className="px-4 py-3 text-right">{tx('Thao tác', 'Actions')}</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {productUnits.map((item) => <tr key={item.id}><td className="px-4 py-3 font-semibold">{item.unitName} {item.baseUnit && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700">{tx('Chuẩn', 'Base')}</span>}</td><td className="px-4 py-3 text-slate-600">1 {item.unitName} = {Number(item.conversionRate).toLocaleString(intlLocale)} {unitProduct.baseUnitName}</td><td className="px-4 py-3"><div className="flex justify-end gap-2"><button type="button" disabled={item.baseUnit} onClick={() => editUnit(item)} className="rounded-lg border p-2 text-slate-600 disabled:opacity-30" title={tx('Sửa tỷ lệ', 'Edit rate')}><Pencil className="h-4 w-4" /></button><button type="button" disabled={item.baseUnit} onClick={() => void deactivateUnit(item.id)} className="rounded-lg border p-2 text-red-600 disabled:opacity-30" title={tx('Xóa đơn vị', 'Delete unit')}><Archive className="h-4 w-4" /></button></div></td></tr>)}
                </tbody>
              </table>
            </div>

            <form onSubmit={saveUnit} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <FormField label={tx('Đơn vị quy đổi', 'Conversion Unit')}><select required disabled={Boolean(editingProductUnit)} value={unitForm.unitId} onChange={(e) => setUnitForm({ ...unitForm, unitId: e.target.value })} className="form-input"><option value="">{tx('Chọn đơn vị', 'Select unit')}</option>{units.filter((unit) => unit.id !== unitProduct.baseUnitId && !productUnits.some((configured) => configured.unitId === unit.id && configured.id !== editingProductUnit?.id)).map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</select></FormField>
              <FormField label={tx(`1 đơn vị bằng bao nhiêu ${unitProduct.baseUnitName}`, `1 unit equals how many ${unitProduct.baseUnitName}`)}><input required type="text" inputMode="decimal" pattern="^(?:0|[1-9]\d*)(?:[.,]\d{0,6})?$" title={tx('Nhập số lớn hơn 0, tối đa 6 chữ số thập phân', 'Enter a number greater than 0, up to 6 decimal places')} value={unitForm.conversionRate} onChange={(e) => { const value = e.target.value; if (/^\d*(?:[.,]\d{0,6})?$/.test(value)) setUnitForm({ ...unitForm, conversionRate: value }); }} className="form-input" placeholder={tx('Ví dụ: 10', 'e.g. 10')} /></FormField>
              <div className="flex gap-2"><button disabled={saving} type="submit" className="rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{editingProductUnit ? tx('Cập nhật', 'Update') : tx('Thêm', 'Add')}</button>{editingProductUnit && <button type="button" onClick={() => { setEditingProductUnit(null); setUnitForm({ unitId: '', conversionRate: '1' }); }} className="rounded-xl border px-4 py-3 text-sm font-bold">{tx('Hủy', 'Cancel')}</button>}</div>
            </form>
          </div>
        </Modal>
      )}

      {priceModal && priceProduct && (
        <Modal title={tx(`Bảng giá — ${priceProduct.productName}`, `Price List — ${priceProduct.productName}`)} onClose={() => setPriceModal(false)} wide>
          <div className="space-y-5">
            <div className="flex justify-end">
              <button type="button" onClick={() => void togglePriceHistory()} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-950 hover:bg-slate-100"><History className="h-4 w-4" /> {showPriceHistory ? tx('Giá hiện hành', 'Current Prices') : tx('Lịch sử giá', 'Price History')}</button>
            </div>

            {showPriceHistory ? (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full table-fixed text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-400"><tr><th className="px-3 py-3">{tx('Đơn vị', 'Unit')}</th><th className="px-3 py-3">{tx('Giá bán', 'Price Rule')}</th><th className="px-3 py-3">{tx('Số lượng', 'Quantity')}</th><th className="px-3 py-3">{tx('Đơn giá', 'Unit Price')}</th><th className="w-56 px-3 py-3">{tx('Hiệu lực', 'Effective Period')}</th><th className="w-36 px-3 py-3">{tx('Trạng thái', 'Status')}</th></tr></thead><tbody className="divide-y divide-slate-100">{priceHistory.map((item) => <tr key={`${item.id}-${item.effectiveFrom}`}><td className="break-words px-3 py-3 font-semibold">{item.unitName}</td><td className="break-words px-3 py-3 font-medium text-slate-700">{item.ruleName}</td><td className="px-3 py-3 text-slate-600">1 {item.unitName}</td><td className="px-3 py-3 font-bold">{formatVnd(item.salePrice, intlLocale, locale)}</td><td className="px-3 py-3 text-xs text-slate-500">{formatDateTime(item.effectiveFrom, intlLocale)}{item.effectiveTo ? ` → ${formatDateTime(item.effectiveTo, intlLocale)}` : tx(' → hiện tại', ' → present')}</td><td className="px-3 py-3"><StatusBadge status={item.status} /></td></tr>)}</tbody></table>
                {!priceHistory.length && <div className="p-6 text-center text-sm text-slate-400">{tx('Chưa có lịch sử thay đổi giá', 'No price change history yet')}</div>}
              </div>
            ) : (
              <>
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full table-fixed text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-400"><tr><th className="px-3 py-3">{tx('Đơn vị', 'Unit')}</th><th className="px-3 py-3">{tx('Giá bán', 'Price Rule')}</th><th className="px-3 py-3">{tx('Số lượng', 'Quantity')}</th><th className="px-3 py-3">{tx('Đơn giá', 'Unit Price')}</th><th className="w-28 px-3 py-3 text-right">{tx('Thao tác', 'Actions')}</th></tr></thead><tbody className="divide-y divide-slate-100">{prices.map((item) => <tr key={item.id}><td className="break-words px-3 py-3 font-semibold">{item.unitName}</td><td className="break-words px-3 py-3 font-medium text-slate-700">{item.ruleName}</td><td className="px-3 py-3 text-slate-600">1 {item.unitName}</td><td className="px-3 py-3 font-black text-slate-900">{formatVnd(item.salePrice, intlLocale, locale)}</td><td className="px-3 py-3"><div className="flex justify-end gap-2"><button type="button" onClick={() => editPrice(item)} className="rounded-lg border p-2 text-slate-600" title={tx('Sửa giá', 'Edit price')}><Pencil className="h-4 w-4" /></button><button type="button" onClick={() => void deactivatePrice(item.id)} className="rounded-lg border p-2 text-red-600" title={tx('Ngừng áp dụng', 'Deactivate')}><Archive className="h-4 w-4" /></button></div></td></tr>)}</tbody></table>
                  {!prices.length && <div className="p-6 text-center text-sm text-slate-400">{tx('Chưa thiết lập giá bán cho sản phẩm', 'No sale prices configured for this product')}</div>}
                </div>

                <form onSubmit={savePrice} className="grid gap-4 sm:grid-cols-2">
                  <FormField label={tx('Đơn vị bán', 'Sale Unit')}><select required disabled={Boolean(editingPrice)} value={priceForm.productUnitId} onChange={(e) => setPriceForm({ ...priceForm, productUnitId: e.target.value })} className="form-input"><option value="">{tx('Chọn đơn vị', 'Select unit')}</option>{productUnits.map((unit) => <option key={unit.id} value={unit.id}>{unit.unitName}{unit.baseUnit ? tx(' (chuẩn)', ' (base)') : ''}</option>)}</select></FormField>
                  <FormField label={tx('Giá bán', 'Price Rule')} hint={tx('Ví dụ: Giá mặc định, giá sỉ', 'e.g. Default price, wholesale price')}><input maxLength={150} value={priceForm.ruleName} onChange={(e) => setPriceForm({ ...priceForm, ruleName: e.target.value })} className="form-input" placeholder={tx('Tự đặt tên hoặc để trống', 'Enter a name or leave blank')} /></FormField>
                  <FormField label={tx('Đơn giá', 'Unit Price')}><input required type="text" inputMode="decimal" value={priceForm.salePrice} onChange={(e) => { const value = e.target.value; if (/^\d*(?:[.,]\d{0,2})?$/.test(value)) setPriceForm({ ...priceForm, salePrice: value }); }} className="form-input" placeholder={tx('Ví dụ: 150000', 'e.g. 150000')} /></FormField>
                  <div className="flex gap-2 sm:col-span-2"><button disabled={saving} type="submit" className="flex-1 rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{editingPrice ? tx('Cập nhật giá', 'Update Price') : tx('Thêm giá bán', 'Add Price')}</button>{editingPrice && <button type="button" onClick={() => { setEditingPrice(null); setPriceForm({ productUnitId: '', salePrice: '', ruleName: '' }); }} className="rounded-xl border px-5 py-3 text-sm font-bold">{tx('Hủy', 'Cancel')}</button>}</div>
                </form>
              </>
            )}
          </div>
        </Modal>
      )}


      <OrderCartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        onChangeUnit={changeCartUnit}
        onChangeQuantity={changeCartQuantity}
        onRemoveItem={removeCartItem}
        onClearCart={clearCart}
        onCheckout={checkoutCart}
      />
    </div>
    </FeatureGate>
  );
}

function TabButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return <button onClick={onClick} className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold ${active ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>{icon}{label}</button>;
}

function ProductTable({ items, onAddToOrder, onEdit, onUnits, onPrices, onDeactivate }: { items: Product[]; onAddToOrder: (item: Product) => void; onEdit: (item: Product) => void; onUnits: (item: Product) => void; onPrices: (item: Product) => void; onDeactivate: (id: number) => void }) {
  const { tx, intlLocale } = useI18n();
  if (!items.length) return <EmptyState label={tx('Chưa có sản phẩm phù hợp', 'No matching products found')} />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-400">
          <tr>
            <th className="px-5 py-3">{tx('Sản phẩm', 'Product')}</th>
            <th className="px-5 py-3">{tx('Danh mục', 'Category')}</th>
            <th className="px-5 py-3">{tx('Số lượng', 'Quantity')}</th>
            <th className="px-5 py-3">{tx('Trạng thái', 'Status')}</th>
            <th className="px-5 py-3 text-right">{tx('Thao tác', 'Actions')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((item) => (
            <tr key={item.id} className="hover:bg-slate-50/70">
              <td className="px-5 py-4">
                <div className="flex items-center gap-3">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.productName}
                      className="h-10 w-10 rounded-xl object-cover border border-slate-200 bg-white flex-shrink-0 shadow-2xs"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 border border-slate-200 text-slate-400 flex-shrink-0">
                      <Boxes className="h-5 w-5" />
                    </div>
                  )}
                  <div>
                    <p className="font-bold text-slate-900">{item.productName}</p>
                    <p className="text-xs text-slate-400 font-mono">{item.productCode}</p>
                  </div>
                </div>
              </td>
              <td className="px-5 py-4 text-slate-600">{item.categoryName || tx('Chưa phân loại', 'Uncategorized')}</td>
              <td className="px-5 py-4 font-semibold text-slate-700">{Number(item.quantityOnHand || 0).toLocaleString(intlLocale)} {item.baseUnitName || tx('đơn vị', 'unit')}</td>
              <td className="px-5 py-4"><StatusBadge status={item.status} /></td>
              <td className="px-5 py-4">
                <div className="flex justify-end gap-2">
                  <button disabled={item.status !== 'ACTIVE'} onClick={() => onAddToOrder(item)} className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30" title={tx('Thêm vào đơn hàng', 'Add to order')}><ShoppingCart className="h-4 w-4" /></button>
                  <button onClick={() => onPrices(item)} className="rounded-lg border border-slate-200 p-2 text-emerald-600 hover:bg-emerald-50" title={tx('Quản lý giá bán', 'Manage prices')}><CircleDollarSign className="h-4 w-4" /></button>
                  <button onClick={() => onUnits(item)} className="rounded-lg border border-slate-200 p-2 text-indigo-600 hover:bg-indigo-50" title={tx('Quản lý đơn vị tính', 'Manage units')}><Ruler className="h-4 w-4" /></button>
                  <RowActions inactive={item.status === 'INACTIVE'} onEdit={() => onEdit(item)} onDeactivate={() => onDeactivate(item.id)} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CategoryTable({ items, onEdit, onDeactivate }: { items: Category[]; onEdit: (item: Category) => void; onDeactivate: (id: number) => void }) {
  const { tx } = useI18n();
  if (!items.length) return <EmptyState label={tx('Chưa có danh mục phù hợp', 'No matching categories found')} />;
  return <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">{tx('Mã', 'Code')}</th><th className="px-5 py-3">{tx('Tên danh mục', 'Category Name')}</th><th className="px-5 py-3">{tx('Mô tả', 'Description')}</th><th className="px-5 py-3">{tx('Trạng thái', 'Status')}</th><th className="px-5 py-3 text-right">{tx('Thao tác', 'Actions')}</th></tr></thead><tbody className="divide-y divide-slate-100">{items.map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-5 py-4 font-mono text-xs font-bold">{item.categoryCode}</td><td className="px-5 py-4 font-bold text-slate-900">{item.categoryName}</td><td className="max-w-xs truncate px-5 py-4 text-slate-500">{item.description || '—'}</td><td className="px-5 py-4"><StatusBadge status={item.status} /></td><td className="px-5 py-4"><RowActions inactive={item.status === 'INACTIVE'} onEdit={() => onEdit(item)} onDeactivate={() => onDeactivate(item.id)} /></td></tr>)}</tbody></table></div>;
}

function RowActions({ inactive, onEdit, onDeactivate }: { inactive: boolean; onEdit: () => void; onDeactivate: () => void }) {
  const { tx } = useI18n();
  return <div className="flex justify-end gap-2"><button onClick={onEdit} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100" title={tx('Chỉnh sửa', 'Edit')}><Pencil className="h-4 w-4" /></button><button disabled={inactive} onClick={onDeactivate} className="rounded-lg border border-slate-200 p-2 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30" title={tx('Vô hiệu hóa', 'Deactivate')}><Archive className="h-4 w-4" /></button></div>;
}

function StatusBadge({ status }: { status: Status }) {
  const { tx } = useI18n();
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{status === 'ACTIVE' ? tx('Đang hoạt động', 'Active') : tx('Ngừng sử dụng', 'Inactive')}</span>;
}

function EmptyState({ label }: { label: string }) {
  return <div className="flex h-56 flex-col items-center justify-center gap-3 text-slate-400"><Boxes className="h-10 w-10 stroke-1" /><p className="text-sm font-medium">{label}</p></div>;
}

function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const { tx } = useI18n();
  return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"><div className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl ${wide ? 'max-w-5xl' : 'max-w-2xl'}`}><div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4"><h2 className="text-lg font-black text-slate-950">{title}</h2><button onClick={onClose} aria-label={tx('Đóng', 'Close')} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button></div><div className="p-6">{children}</div></div></div>;
}

function FormField({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">{label}</span>{children}{hint && <span className="mt-1.5 block text-xs font-medium text-slate-400">{hint}</span>}</label>;
}

function SelectControl({ value, onChange, children }: { value: string; onChange: (value: string) => void; children: React.ReactNode }) {
  return <div className="relative"><select value={value} onChange={(e) => onChange(e.target.value)} className="form-input appearance-none bg-white pr-10">{children}</select><ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /></div>;
}

function StatusSelect({ value, onChange }: { value: Status; onChange: (value: Status) => void }) {
  const { tx } = useI18n();
  return <select value={value} onChange={(e) => onChange(e.target.value as Status)} className="form-input"><option value="ACTIVE">{tx('Đang hoạt động', 'Active')}</option><option value="INACTIVE">{tx('Ngừng sử dụng', 'Inactive')}</option></select>;
}

function SubmitButton({ saving }: { saving: boolean }) {
  const { tx } = useI18n();
  return <button disabled={saving} type="submit" className="w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50">{saving ? tx('Đang lưu...', 'Saving...') : tx('Lưu thay đổi', 'Save Changes')}</button>;
}

function formatVnd(value: number, intlLocale: string, locale: string) {
  return locale === 'en'
    ? `${Number(value || 0).toLocaleString(intlLocale)}đ`
    : `${Number(value || 0).toLocaleString(intlLocale)} ₫`;
}

function formatDateTime(value: string, intlLocale: string) {
  return new Intl.DateTimeFormat(intlLocale, {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value));
}

function parseQuantity(value: string) {
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 1000) / 1000 : 0;
}

function formatQuantity(value: number, intlLocale: string) {
  return Number(value || 0).toLocaleString(intlLocale, { maximumFractionDigits: 3 });
}

function formatQuantityInput(value: number) {
  return String(roundDown3(value));
}

function normalizeQuantityInput(value: string, allowsFraction: boolean): string | null {
  const normalized = value.trim().replace(',', '.');
  if (!normalized) return '';
  const pattern = allowsFraction ? /^\d+(?:\.\d{0,3})?$/ : /^\d+$/;
  if (!pattern.test(normalized)) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  if (parsed > 999_999_999_999_999.999) return null;
  return normalized;
}

function roundDown3(value: number) {
  return Math.floor(Math.max(0, value) * 1000 + Number.EPSILON) / 1000;
}

function allowsFractionalQuantity(unitCode?: string) {
  const code = (unitCode || '').trim().toUpperCase();
  return code === 'KG' || code === 'LIT';
}
