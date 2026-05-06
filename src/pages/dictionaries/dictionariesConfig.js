// =====================================================================
// DICTIONARIES — FE config
// =====================================================================
// Mirrors `backend/src/modules/dictionaries/dictionaries.registry.ts`.
// Keep these two files in sync: a column added here without a matching
// `field` on the registry will simply be ignored by the backend; a
// field added on the registry without a column here won't be shown.
//
// `kind` controls the rendering surface:
//   - 'inline'  : standard table rows with inline edit-in-place
//   - 'custom'  : section ships its own component (e.g. Procedures)
//
// `columns[].type`:
//   - 'string'  : plain text input
//   - 'number'  : numeric input
//   - 'fk'      : dropdown sourced from `refApiKey` dictionary;
//                 server returns `<key>` (id) + `<key>Name` (label).
// =====================================================================

export const SIDEBAR_GROUPS = [
  {
    title: 'Локації',
    items: [
      { apiKey: 'clinics', title: 'Клініки', readOnly: true, hidden: true },
      { apiKey: 'countries', title: 'Країни' },
      { apiKey: 'cities', title: 'Міста' },
    ],
  },
  {
    title: 'Закупівлі та склад',
    items: [
      { apiKey: 'materialCategories', title: 'Категорії матеріалів' },
      { apiKey: 'materialManufacturers', title: 'Виробники' },
      { apiKey: 'suppliers', title: 'Постачальники' },
      { apiKey: 'materialPackagingTypes', title: 'Типи упаковки' },
      { apiKey: 'materialBaseUnits', title: 'Одиниці виміру' },
    ],
  },
  {
    title: 'Управління клінікою',
    items: [
      { apiKey: 'rooms', title: 'Кабінети' },
      { apiKey: 'doctorSpecializations', title: 'Спеціалізації лікарів' },
    ],
  },
  {
    title: 'Прайс та фінанси',
    items: [
      { apiKey: 'procedures', title: 'Процедури', kind: 'custom' },
      { apiKey: 'procedureCategories', title: 'Категорії процедур' },
      { apiKey: 'paymentMethods', title: 'Способи оплати' },
    ],
  },
];

export const DICTIONARY_CONFIGS = {
  countries: {
    apiKey: 'countries',
    title: 'Довідник: Країни',
    subtitle: 'Управління списком країн системи',
    kind: 'inline',
    addLabel: '+ Додати країну',
    columns: [
      { key: 'name', label: 'Назва', type: 'string', required: true },
    ],
  },
  cities: {
    apiKey: 'cities',
    title: 'Довідник: Міста',
    subtitle: 'Управління списком міст',
    kind: 'inline',
    addLabel: '+ Додати місто',
    columns: [
      { key: 'name', label: 'Назва', type: 'string', required: true },
      {
        key: 'countryId',
        label: 'Країна',
        type: 'fk',
        required: true,
        refApiKey: 'countries',
        // The backend returns the denormalised `<refKey>Name` alongside
        // the FK id. The table component reads this for the view-mode
        // cell and falls back to a lookup against the dropdown options
        // when missing (e.g. just after create).
        labelKey: 'countryName',
      },
    ],
  },

  materialCategories: {
    apiKey: 'materialCategories',
    title: 'Довідник: Категорії матеріалів',
    subtitle: 'Групування матеріалів на складі',
    kind: 'inline',
    addLabel: '+ Додати категорію',
    columns: [{ key: 'name', label: 'Назва', type: 'string', required: true }],
  },
  materialManufacturers: {
    apiKey: 'materialManufacturers',
    title: 'Довідник: Виробники',
    subtitle: 'Управління виробниками матеріалів',
    kind: 'inline',
    addLabel: '+ Додати виробника',
    columns: [
      { key: 'name', label: 'Назва', type: 'string', required: true },
      {
        key: 'countryId',
        label: 'Країна',
        type: 'fk',
        required: true,
        refApiKey: 'countries',
        labelKey: 'countryName',
      },
    ],
  },
  suppliers: {
    apiKey: 'suppliers',
    title: 'Довідник: Постачальники',
    subtitle: 'Контактні дані постачальників',
    kind: 'inline',
    addLabel: '+ Додати постачальника',
    columns: [
      { key: 'name', label: 'Назва', type: 'string', required: true },
      { key: 'phone', label: 'Телефон', type: 'string' },
      { key: 'address', label: 'Адреса', type: 'string' },
      {
        key: 'cityId',
        label: 'Місто',
        type: 'fk',
        refApiKey: 'cities',
        labelKey: 'cityName',
      },
    ],
  },
  materialPackagingTypes: {
    apiKey: 'materialPackagingTypes',
    title: 'Довідник: Типи упаковки',
    subtitle: 'Як саме поставляються матеріали',
    kind: 'inline',
    addLabel: '+ Додати тип упаковки',
    columns: [{ key: 'name', label: 'Назва', type: 'string', required: true }],
  },
  materialBaseUnits: {
    apiKey: 'materialBaseUnits',
    title: 'Довідник: Одиниці виміру',
    subtitle: 'Базові одиниці для обліку матеріалів',
    kind: 'inline',
    addLabel: '+ Додати одиницю',
    columns: [{ key: 'name', label: 'Назва', type: 'string', required: true }],
  },

  rooms: {
    apiKey: 'rooms',
    title: 'Довідник: Кабінети',
    subtitle: 'Керування доступними приміщеннями клінік',
    kind: 'inline',
    addLabel: '+ Додати кабінет',
    columns: [
      { key: 'number', label: 'Номер', type: 'string', required: true },
      {
        key: 'clinicId',
        label: 'Клініка',
        type: 'fk',
        required: true,
        refApiKey: 'clinics',
        labelKey: 'clinicName',
      },
      { key: 'floor', label: 'Поверх', type: 'number' },
    ],
  },

  doctorSpecializations: {
    apiKey: 'doctorSpecializations',
    title: 'Довідник: Спеціалізації лікарів',
    subtitle: 'Перелік лікарських спеціальностей',
    kind: 'inline',
    addLabel: '+ Додати спеціалізацію',
    columns: [{ key: 'name', label: 'Назва', type: 'string', required: true }],
  },

  procedureCategories: {
    apiKey: 'procedureCategories',
    title: 'Довідник: Категорії процедур',
    subtitle: 'Групування процедур у прайсі',
    kind: 'inline',
    addLabel: '+ Додати категорію',
    columns: [{ key: 'name', label: 'Назва', type: 'string', required: true }],
  },
  paymentMethods: {
    apiKey: 'paymentMethods',
    title: 'Довідник: Способи оплати',
    subtitle: 'Доступні способи оплати рахунків',
    kind: 'inline',
    addLabel: '+ Додати спосіб оплати',
    columns: [{ key: 'name', label: 'Назва', type: 'string', required: true }],
  },

  procedures: {
    apiKey: 'procedures',
    title: 'Довідник: Процедури',
    subtitle: 'Управління прайс-листом та категоріями послуг клініки',
    kind: 'custom',
  },
};
