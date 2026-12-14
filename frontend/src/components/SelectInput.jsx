import { useRef } from 'react';
import Select from 'react-select';
import AsyncSelect from 'react-select/async';
import { request } from '@/utils/request';

const getSelectStyles = (compact = false) => ({
  control: (base, state) => ({
    ...base,
    minHeight: compact ? '34px' : '42px',
    borderRadius: compact ? '0.5rem' : '0.75rem',
    borderColor: state.isFocused ? '#ea580c' : '#e2e8f0',
    boxShadow: state.isFocused ? '0 0 0 2px rgba(234, 88, 12, 0.15)' : 'none',
    backgroundColor: '#ffffff',
    fontSize: compact ? '0.75rem' : '0.875rem',
    '&:hover': {
      borderColor: state.isFocused ? '#ea580c' : '#cbd5e1',
    },
  }),
  valueContainer: (base) => ({
    ...base,
    padding: compact ? '0 8px' : '2px 12px',
  }),
  input: (base) => ({
    ...base,
    margin: 0,
    padding: 0,
  }),
  option: (base, state) => ({
    ...base,
    fontSize: compact ? '0.75rem' : '0.875rem',
    backgroundColor: state.isSelected
      ? '#ea580c'
      : state.isFocused
      ? '#fff7ed'
      : '#ffffff',
    color: state.isSelected ? '#ffffff' : '#1e293b',
    cursor: 'pointer',
  }),
  indicatorSeparator: () => null,
  dropdownIndicator: (base) => ({
    ...base,
    padding: compact ? '0 6px' : '0 8px',
  }),
  menu: (base) => ({
    ...base,
    borderRadius: '0.75rem',
    overflow: 'hidden',
    border: '1px solid #e2e8f0',
    boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.1)',
    zIndex: 60,
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: 9999,
  }),
});

export function AsyncApiSelect({
  endpoint,
  mapOption,
  value,
  onChange,
  placeholder = 'Cari & pilih...',
  isClearable = true,
  compact = false,
  className = '',
  extraParams = {},
}) {
  const timerRef = useRef(null);

  const loadOptions = (inputValue) =>
    new Promise((resolve) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(async () => {
        try {
          const res = await request({
            url: endpoint,
            params: { search: inputValue, limit: 25, ...extraParams },
            showErrorToast: false,
          });
          resolve((res.data || []).map(mapOption));
        } catch {
          resolve([]);
        }
      }, 300);
    });

  return (
    <AsyncSelect
      cacheOptions
      defaultOptions
      loadOptions={loadOptions}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      isClearable={isClearable}
      noOptionsMessage={() => 'Data tidak ditemukan'}
      loadingMessage={() => 'Mencari...'}
      menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
      styles={getSelectStyles(compact)}
      className={className}
    />
  );
}

export function SelectInput({
  options = [],
  value,
  onChange,
  placeholder = 'Pilih...',
  isSearchable = true,
  isClearable = false,
  compact = false,
  className = '',
}) {
  const selectedOption = options.find((o) => o.value === value) || null;

  return (
    <Select
      options={options}
      value={selectedOption}
      onChange={(opt) => onChange(opt ? opt.value : '')}
      placeholder={placeholder}
      isSearchable={isSearchable}
      isClearable={isClearable}
      noOptionsMessage={() => 'Tidak ada opsi'}
      menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
      styles={getSelectStyles(compact)}
      className={className}
    />
  );
}
