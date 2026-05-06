import React, { useState, useMemo } from 'react';
import {
  Dialog, Box, Typography, IconButton, Button, TextField,
  InputAdornment, List, ListItem, ListItemText, Divider, Chip
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import AddCircleOutlinedIcon from '@mui/icons-material/AddCircleOutlined';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';

const AddProceduresModal = ({ open, onClose, doctorId, availableProcedures = [], onSave, isSaving }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProcs, setSelectedProcs] = useState([]);

  // Локальний пошук по доступних процедурах
  const filteredAvailable = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return availableProcedures.filter(proc =>
      proc.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !selectedProcs.some(s => s.id === proc.id)
    );
  }, [searchQuery, availableProcedures, selectedProcs]);

  const handleSelect = (proc) => {
    setSelectedProcs([...selectedProcs, proc]);
    setSearchQuery(''); // Очищуємо пошук після вибору
  };

  const handleRemove = (id) => {
    setSelectedProcs(selectedProcs.filter(p => p.id !== id));
  };

  const handleSave = () => {
    const ids = selectedProcs.map(p => p.id);
    onSave(ids);
    setSelectedProcs([]); // Скидаємо вибір після збереження
  };

  const handleCancel = () => {
    setSelectedProcs([]);
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleCancel} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: '28px', p: 1 } }}>
      <Box sx={{ p: 3 }}>
        {/* Заголовок */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Typography variant="h5" sx={{ fontWeight: 800, color: '#151C22', fontFamily: 'Manrope' }}>
            Додати процедури
          </Typography>
          <IconButton onClick={handleCancel} sx={{ bgcolor: '#F1F5F9' }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>

        {/* Поле пошуку */}
        <TextField
          fullWidth
          placeholder="Пошук процедури за назвою..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ color: '#94A3B8' }} />
              </InputAdornment>
            ),
            sx: { borderRadius: '16px', bgcolor: '#F8FAFC', '& fieldset': { borderColor: '#E2E8F0' }, fontWeight: 600 }
          }}
          sx={{ mb: 2 }}
        />

        {/* Результати пошуку */}
        {searchQuery.trim() !== '' && (
          <Box sx={{ 
            maxHeight: '200px', overflowY: 'auto', mb: 3, 
            border: '1px solid #E2E8F0', borderRadius: '16px', bgcolor: '#FFF' 
          }}>
            <List disablePadding>
              {filteredAvailable.length > 0 ? (
                filteredAvailable.map((proc) => (
                  <ListItem 
                    key={proc.id} 
                    button 
                    onClick={() => handleSelect(proc)}
                    sx={{ borderBottom: '1px solid #F1F5F9', py: 1.5 }}
                  >
                    <ListItemText 
                      primary={proc.name} 
                      secondary={proc.categoryName}
                      primaryTypographyProps={{ fontWeight: 700, color: '#1E293B' }}
                      secondaryTypographyProps={{ color: '#64748B', fontWeight: 600, fontSize: '0.8rem' }}
                    />
                    <AddCircleOutlinedIcon sx={{ color: '#3525CD' }} />
                  </ListItem>
                ))
              ) : (
                <Typography sx={{ p: 2, textAlign: 'center', color: '#94A3B8', fontWeight: 600 }}>
                  Нічого не знайдено
                </Typography>
              )}
            </List>
          </Box>
        )}

        {/* Блок обраних процедур */}
        <Box sx={{ mt: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography sx={{ fontWeight: 800, color: '#1E293B' }}>
              Обрано для додавання
            </Typography>
            <Chip 
              label={selectedProcs.length} 
              sx={{ bgcolor: '#3525CD', color: '#FFF', fontWeight: 800, height: '24px' }} 
            />
          </Box>

          <Box sx={{ 
            minHeight: '120px', maxHeight: '250px', overflowY: 'auto', 
            bgcolor: '#F8FAFC', borderRadius: '20px', p: 1, border: '1px dashed #CBD5E1' 
          }}>
            {selectedProcs.length === 0 ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100px' }}>
                <Typography sx={{ color: '#94A3B8', fontWeight: 600, fontSize: '0.9rem' }}>
                  Виберіть процедури з пошуку вище
                </Typography>
              </Box>
            ) : (
              <List disablePadding>
                {selectedProcs.map((proc) => (
                  <Box key={proc.id} sx={{ 
                    display: 'flex', alignItems: 'center', bgcolor: '#FFF', 
                    m: 1, p: 1.5, borderRadius: '12px', border: '1px solid #E2E8F0' 
                  }}>
                    <CheckCircleIcon sx={{ color: '#10B981', mr: 1.5, fontSize: 20 }} />
                    <Box sx={{ flexGrow: 1 }}>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: '#1E293B' }}>{proc.name}</Typography>
                      <Typography sx={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 600 }}>{proc.categoryName}</Typography>
                    </Box>
                    <IconButton size="small" onClick={() => handleRemove(proc.id)} sx={{ color: '#94A3B8', '&:hover': { color: '#EF4444' } }}>
                      <DeleteOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Box>
                ))}
              </List>
            )}
          </Box>
        </Box>

        {/* Кнопки дій */}
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, mt: 4 }}>
          <Button 
            onClick={handleCancel}
            sx={{ color: '#64748B', fontWeight: 700, textTransform: 'none', px: 3 }}
          >
            Скасувати
          </Button>
          <Button
            variant="contained"
            disabled={selectedProcs.length === 0 || isSaving}
            onClick={handleSave}
            sx={{ 
              bgcolor: '#3525CD', borderRadius: '12px', textTransform: 'none', 
              fontWeight: 700, px: 4, py: 1, boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.25)',
              '&:hover': { bgcolor: '#2b1eb3' }
            }}
          >
            {isSaving ? 'Збереження...' : 'Зберегти'}
          </Button>
        </Box>
      </Box>
    </Dialog>
  );
};

export default AddProceduresModal;