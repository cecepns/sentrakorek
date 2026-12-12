export const formatRp = (value) => {
  const num = Number(value || 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const formatDateTime = (dateStr) => {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/**
 * Hitung harga otomatis ecer vs grosir bertingkat berdasarkan qty & tier toko
 */
export const calculateTierPrice = (product, qty, forcePriceType = 'auto') => {
  const retail = Number(product.retail_price || 0);
  const tiers = Array.isArray(product.wholesale_tiers) ? product.wholesale_tiers : [];

  if (forcePriceType === 'ecer') {
    return { priceType: 'ecer', unitPrice: retail };
  }

  const sortedTiers = [...tiers].sort((a, b) => Number(b.min_qty) - Number(a.min_qty));
  const matched = sortedTiers.find((t) => qty >= Number(t.min_qty));

  if (matched) {
    return { priceType: 'grosir', unitPrice: Number(matched.price) };
  }

  if (forcePriceType === 'grosir' && sortedTiers.length > 0) {
    const lowestTier = [...tiers].sort((a, b) => Number(a.min_qty) - Number(b.min_qty))[0];
    return { priceType: 'grosir', unitPrice: Number(lowestTier.price) };
  }

  return { priceType: 'ecer', unitPrice: retail };
};

export const getImageUrl = (imagePath) => {
  if (!imagePath) return null;
  if (imagePath.startsWith('http')) return imagePath;
  const base = import.meta.env.VITE_UPLOAD_URL || 'https://api.kingcreativestudio.my.id/sentrakorek';
  return `${base}${imagePath}`;
};
