// context/AuthContext.js
'use client'
import React, { createContext, useContext, useState, useEffect } from 'react';

interface ShopUser {
  _id:string; ownerName:string; shopName:string; email:string; phoneNumber:string;
  location:string; category:string; createdAt:string; updatedAt:string
}
const AuthContext = createContext<ReturnType<typeof useAuthState> | undefined>(undefined);

function useAuthState() {
  const [user, setUser] = useState<ShopUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      if (localStorage.getItem('token')) setUser(JSON.parse(localStorage.getItem('user') || 'null'));
    } catch { setUser(null); }
    setLoading(false);
  }, []);


  const login = async (email: string, password: string) => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || 'The sign-in service is unavailable. Please try again later.');
    }

    const data = await response.json();
    sessionStorage.removeItem('ad:local-register');
    localStorage.removeItem('ad:signed-out');
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user)); 
    setUser(data.user); 
    setLoading(false)
  };

  const signup = async (userData: Omit<ShopUser, '_id'|'createdAt'|'updatedAt'> & {password:string}) => {
    const response = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(userData),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || 'Signup failed');
    }

    const data = await response.json();
    sessionStorage.removeItem('ad:local-register');
    localStorage.removeItem('ad:signed-out');
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user)); 
    setUser(data.user); 
  };

  const logout = () => {
    if (!sessionStorage.getItem('ad:local-register')) localStorage.setItem('ad:signed-out','1');
    sessionStorage.removeItem('ad:local-register');
    localStorage.removeItem('token');
    localStorage.removeItem('user'); 
    setUser(null); 
  };



  return { user, loading, login, signup, logout };
}

export function AuthProvider({ children }: React.PropsWithChildren) {
  const value = useAuthState();
  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};