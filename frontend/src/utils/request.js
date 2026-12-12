import { api } from './api';
import toast from 'react-hot-toast';

export const request = async ({
  method = 'GET',
  url,
  data = null,
  params = null,
  headers = {},
  showErrorToast = true,
}) => {
  try {
    const response = await api({
      method,
      url,
      data,
      params,
      headers,
    });
    return response.data;
  } catch (error) {
    const message = error.response?.data?.message || error.message || 'Terjadi kesalahan pada server';
    if (showErrorToast) {
      toast.error(message);
    }
    throw new Error(message);
  }
};
