import { useState, useEffect, useCallback } from 'react';
import { request } from '@/utils/request';
import { useDebounce } from './useDebounce';

export function usePaginatedFetch(endpoint, initialFilters = {}) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(initialFilters);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  const debouncedSearch = useDebounce(search, 350);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await request({
        method: 'GET',
        url: endpoint,
        params: {
          page,
          limit,
          search: debouncedSearch,
          ...filters,
        },
        showErrorToast: false,
      });
      setData(res.data || []);
      setPagination(res.pagination || { page, limit, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [endpoint, page, limit, debouncedSearch, filters]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSearchChange = (val) => {
    setSearch(val);
    setPage(1);
  };

  const handleLimitChange = (newLimit) => {
    setLimit(Number(newLimit));
    setPage(1);
  };

  return {
    data,
    loading,
    error,
    page,
    setPage,
    limit,
    handleLimitChange,
    search,
    handleSearchChange,
    filters,
    setFilters,
    pagination,
    refetch: fetchData,
  };
}
