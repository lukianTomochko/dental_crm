import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { Provider } from 'react-redux';
import { store } from './app/store.js';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { theme } from './config/theme.js'; 

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <CssBaseline /> {/* Скидає стандартні стилі і застосовує фон */}
        <App />
      </ThemeProvider>
    </Provider>
  </React.StrictMode>,
);