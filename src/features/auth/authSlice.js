import { createSlice } from '@reduxjs/toolkit';

// Hydrates Redux state from storage on app load.
// sessionStorage — cleared when the tab closes; localStorage — survives browser restart.
const loadStateFromStorage = () => {
  try {
    const token = sessionStorage.getItem('token') || localStorage.getItem('token');
    const role  = sessionStorage.getItem('role')  || localStorage.getItem('role');
    const user  = sessionStorage.getItem('user')  || localStorage.getItem('user');

    if (token) {
      return {
        user: user ? JSON.parse(user) : null,
        role: role || null,
        token,
        isAuthenticated: true,
      };
    }
  } catch (e) {
    console.error('Помилка читання зі сховища', e);
  }

  return {
    user: null,
    role: null,
    token: null,
    isAuthenticated: false,
  };
};

const initialState = loadStateFromStorage();

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      const { user, role, token, persist = false } = action.payload;
      state.user  = user;
      state.role  = role;
      state.token = token;
      state.isAuthenticated = true;

      // persist=true → localStorage (stays after restart); persist=false → sessionStorage (tab-scoped).
      const storage = persist ? localStorage : sessionStorage;
      storage.setItem('token', token);
      storage.setItem('role', role);
      if (user) storage.setItem('user', JSON.stringify(user));
    },
    logout: (state) => {
      state.user  = null;
      state.role  = null;
      state.token = null;
      state.isAuthenticated = false;

      // Clear both storages — the user may have toggled rememberMe between sessions.
      ['localStorage', 'sessionStorage'].forEach((key) => {
        window[key].removeItem('token');
        window[key].removeItem('role');
        window[key].removeItem('user');
      });
    },
  },
});

export const { setCredentials, logout } = authSlice.actions;
export default authSlice.reducer;