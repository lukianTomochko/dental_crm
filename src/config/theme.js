import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    background: {
      default: '#F6FAFF', // Основний глобальний фон
      paper: '#FFFFFF',   // Колір карток
    },
    primary: {
      main: '#4F46E5',    // Яскравий індиго
    },
    text: {
      primary: '#151C22', // Глибокий темно-синій індиго для заголовків
      secondary: '#464555',// Приглушений сіро-синій
    },
    error: {
      main: '#7E3000',    // Теракотовий проблемний
    },
    info: {
      main: '#C3C0FF',    // Лавандовий нормальний
    }
  },
  typography: {
    fontFamily: '"Inter", sans-serif', // Базовий шрифт
    h4: {
      fontFamily: '"Manrope", sans-serif',
      fontWeight: 700,
      color: '#151C22',
    },
    h5: {
      fontFamily: '"Manrope", sans-serif',
      fontWeight: 700,
      color: '#151C22',
    },
    button: {
      fontFamily: '"Inter", sans-serif',
      fontWeight: 600,
      textTransform: 'none', // Відміняємо капслок на кнопках
    },
  },
  shape: {
    borderRadius: 24, // Значні заокруглення кутів
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: {
          boxShadow: '0px 12px 40px rgba(21, 28, 34, 0.06)', // Максимально розсіяна тінь
          borderRadius: '24px',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        containedPrimary: {
          background: 'linear-gradient(90deg, #3525CD 0%, #4F46E5 100%)', // Градієнт кнопок дії
          boxShadow: 'none',
          padding: '12px 24px',
          borderRadius: '24px',
          '&:hover': {
            boxShadow: '0px 8px 20px rgba(79, 70, 229, 0.25)', // М'яке світіння при наведенні
          },
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            backgroundColor: '#E2E9F1', // М'який фон полів вводу
            borderRadius: '16px',
            '& fieldset': {
              border: 'none', // Відмова від жорстких ліній
            },
            '&:hover fieldset': {
              border: 'none',
            },
            '&.Mui-focused fieldset': {
              border: '2px solid rgba(79, 70, 229, 0.15)', // Ледь помітний контур при фокусі
            },
            '&.Mui-focused': {
              backgroundColor: '#EDF4FC', // Світлішає при фокусуванні
            },
          },
          '& .MuiInputBase-input': {
            padding: '14px 16px',
            color: '#151C22',
            '&::placeholder': {
              color: '#464555',
              opacity: 0.7,
            },
          },
        },
      },
    },
  },
});