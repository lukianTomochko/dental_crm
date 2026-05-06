import React from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logout } from '../../features/auth/authSlice';
import { auth } from '../../config/firebase';
import { signOut } from 'firebase/auth';
import { 
  Box, Drawer, Typography, List, ListItem, ListItemButton, 
  ListItemIcon, ListItemText, Divider 
} from '@mui/material';

// Нові іконки, підібрані під твій Figma-макет
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import PeopleOutlinedIcon from '@mui/icons-material/PeopleOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined'; // Для Персоналу
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import InsertChartOutlinedIcon from '@mui/icons-material/InsertChartOutlined';
import GridViewOutlinedIcon from '@mui/icons-material/GridViewOutlined'; // Довідники
import CreditCardOutlinedIcon from '@mui/icons-material/CreditCardOutlined'; // Оплата
import BusinessOutlinedIcon from '@mui/icons-material/BusinessOutlined'; // Клініки
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'; // Кабінет
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';

const drawerWidth = 280;

const menuItems = [
  { title: 'Розклад', path: '/schedule', icon: <CalendarMonthOutlinedIcon />, roles: ['Admin'] },
  { title: 'Пацієнти', path: '/patients', icon: <PeopleOutlinedIcon />, roles: ['Admin', 'Doctor'] },
  { title: 'Персонал', path: '/personnel', icon: <BadgeOutlinedIcon />, roles: ['System'] },
  { title: 'Склад', path: '/inventory', icon: <Inventory2OutlinedIcon />, roles: ['SupplyManager'] },
  { title: 'Постачання', path: '/supply', icon: <LocalShippingOutlinedIcon />, roles: ['SupplyManager'] },
  { title: 'Аналітика', path: '/analytics', icon: <InsertChartOutlinedIcon />, roles: ['Admin'] },
  { title: 'Клініки', path: '/clinics', icon: <BusinessOutlinedIcon />, roles: ['System'] },
  { title: 'Довідники', path: '/directories', icon: <GridViewOutlinedIcon />, roles: ['System'] },
  { title: 'Оплата та Рахунки', path: '/billing', icon: <CreditCardOutlinedIcon />, roles: ['Admin'] },
  { title: 'Особистий кабінет', path: '/profile', icon: <PersonOutlineOutlinedIcon />, roles: ['Doctor'] },
];

const MainLayout = () => {
  const { role, user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await signOut(auth);
    dispatch(logout());
    navigate('/login');
  };

  // Фільтрація меню за роллю
  const filteredMenu = menuItems.filter(item => item.roles.includes(role));

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: '#F6FAFF' }}>
      
      {/* Бічне меню (Sidebar) */}
      <Drawer
        variant="permanent"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: drawerWidth,
            boxSizing: 'border-box',
            borderRight: 'none',
            bgcolor: '#F2F5F9', // Світло-сірий фон з макету
            px: 2, // Відступи по боках
            py: 2,
            display: 'flex',
            flexDirection: 'column'
          },
        }}
      >
        {/* Логотип та Назва */}
        <Box sx={{ px: 2, mb: 4 }}>
          <Typography variant="h5" sx={{ color: '#2A2A54', fontWeight: 700, fontFamily: 'Manrope' }}>
            Dental CRM
          </Typography>
          <Typography variant="body2" sx={{ color: '#8A94A6', fontWeight: 500, mt: 0.5 }}>
            {user?.clinicName || 'Клініка'}
          </Typography>
        </Box>

        {/* Навігація */}
        <List sx={{ flexGrow: 1 }}>
          {filteredMenu.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <ListItem key={item.title} disablePadding sx={{ mb: 0.5 }}>
                <ListItemButton
                  onClick={() => navigate(item.path)}
                  sx={{
                    borderRadius: '16px', // Округла форма як у Figma
                    bgcolor: isActive ? '#FFFFFF' : 'transparent',
                    color: isActive ? '#3525CD' : '#464555', // Активний колір синій, неактивний сірий
                    py: 1.5,
                    px: 2,
                    '&:hover': {
                      bgcolor: isActive ? '#FFFFFF' : 'rgba(255,255,255,0.4)',
                    },
                  }}
                >
                  <ListItemIcon sx={{ 
                    color: isActive ? '#3525CD' : '#464555', 
                    minWidth: 40 
                  }}>
                    {item.icon}
                  </ListItemIcon>
                  <ListItemText 
                    primary={item.title} 
                    primaryTypographyProps={{ 
                      fontWeight: isActive ? 600 : 500, 
                      fontSize: '0.95rem'
                    }} 
                  />
                </ListItemButton>
              </ListItem>
            );
          })}
        </List>

        {/* Нижня секція (Вихід) */}
        <Box>
          <Divider sx={{ mb: 2, opacity: 0.5 }} />
          
          {/* Інформація про користувача (опціонально, можна прибрати якщо забагато) */}
          <Typography variant="caption" sx={{ px: 2, color: '#8A94A6', display: 'block', mb: 1 }}>
            Увійшли як: <strong>{user?.fullName || user?.login}</strong>
            {role ? ` (${role})` : ''}
          </Typography>

          <ListItem disablePadding>
            <ListItemButton
              onClick={handleLogout}
              sx={{
                borderRadius: '16px',
                color: '#464555',
                py: 1.5,
                px: 2,
                '&:hover': { bgcolor: 'rgba(255,255,255,0.4)' },
              }}
            >
              <ListItemIcon sx={{ color: '#464555', minWidth: 40 }}>
                <LogoutOutlinedIcon />
              </ListItemIcon>
              <ListItemText 
                primary="Вийти" 
                primaryTypographyProps={{ fontWeight: 500, fontSize: '0.95rem' }} 
              />
            </ListItemButton>
          </ListItem>
        </Box>
      </Drawer>

      {/* Основний контент сторінки */}
      <Box component="main" sx={{ flexGrow: 1, p: 4, width: `calc(100% - ${drawerWidth}px)` }}>
        <Outlet />
      </Box>
    </Box>
  );
};

export default MainLayout;