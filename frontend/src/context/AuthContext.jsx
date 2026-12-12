import { createContext, useContext, useState } from 'react';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('sentra_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const login = async (phone, password) => {
    const res = await request({
      method: 'POST',
      url: API_ENDPOINTS.AUTH.LOGIN,
      data: { phone, password },
    });
    localStorage.setItem('sentra_token', res.data.token);
    localStorage.setItem('sentra_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const registerCustomer = async (payload) => {
    const res = await request({
      method: 'POST',
      url: API_ENDPOINTS.AUTH.REGISTER_CUSTOMER,
      data: payload,
    });
    localStorage.setItem('sentra_token', res.data.token);
    localStorage.setItem('sentra_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem('sentra_token');
    localStorage.removeItem('sentra_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, registerCustomer, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
