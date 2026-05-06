import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

/**
 * Serialise the analytics filter object into a query-string. Drops
 * null / undefined / empty-string values so the cache key (which
 * RTK Query derives from the URL) doesn't fragment when one filter
 * is cleared but others stay. Date values pass through verbatim
 * (yyyy-mm-dd); numbers are coerced to strings.
 */
function buildAnalyticsQs(filters = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) {
    if (v == null || v === '') continue;
    p.set(k, String(v));
  }
  return p.toString();
}

export const apiSlice = createApi({
  reducerPath: 'api',
  // Вказуємо адресу нашого Nest.js сервера
  baseQuery: fetchBaseQuery({
    baseUrl: 'http://localhost:3000',
    // Attach the Firebase ID token (saved in Redux on login) to every
    // request. Endpoints that don't need auth simply ignore it; the
    // protected ones (e.g. /doctors/me) verify it server-side.
    prepareHeaders: (headers, { getState }) => {
      const state = getState();
      const token = state?.auth?.token;
      if (token) headers.set('Authorization', `Bearer ${token}`);
      // X-Current-Uid carries the logged-in Firebase UID so the
      // backend can enforce per-request authorization checks (e.g.
      // the self-deletion guard on DELETE /users/:uid). Safe to send
      // on every request — endpoints that don't care just ignore it.
      const uid = state?.auth?.user?.uid;
      if (uid) headers.set('X-Current-Uid', uid);
      return headers;
    },
  }),
  endpoints: (builder) => ({
    // Створюємо хук для отримання пацієнтів
    getPatients: builder.query({
      query: () => '/patients',
    }),
    createPatient: builder.mutation({
      query: (data) => ({
        url: 'patients',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Patients'],
    }),
    updatePatient: builder.mutation({
      query: ({ id, data }) => ({
        url: `patients/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: (result, error, arg) => [
        'Patients',
        { type: 'PatientSummary', id: arg?.id },
      ],
    }),
    deletePatient: builder.mutation({
      query: (id) => ({ url: `patients/${id}`, method: 'DELETE' }),
      invalidatesTags: (result, error, id) => [
        'Patients',
        { type: 'PatientSummary', id },
      ],
    }),
    getPatientsRegistry: builder.query({
      query: ({
        page = 1,
        limit = 10,
        search = '',
        sort = 'name_asc',
        filter = 'all',
        clinicId,
        role,
        doctorId,
      } = {}) => {
        const params = new URLSearchParams();
        params.append('page', page);
        params.append('limit', limit);
        if (search) params.append('search', search);
        if (sort) params.append('sort', sort);
        if (filter) params.append('filter', filter);
        if (clinicId) params.append('clinicId', clinicId);
        if (role) params.append('role', role);
        if (doctorId) params.append('doctorId', doctorId);
        return `patients/registry?${params.toString()}`;
      },
      providesTags: ['Patients'],
    }),
    getDailySchedule: builder.query({
      query: ({ date, clinicId }) => `/appointments/daily?date=${date}&clinicId=${clinicId}`,
      providesTags: ['Schedule'],
    }),
    searchPatients: builder.query({
      query: (searchTerm) => `patients/search?q=${searchTerm}`,
    }),
    getDoctorProcedures: builder.query({
      query: (doctorId) => `appointments/doctors/${doctorId}/procedures`,
      providesTags: ['Procedures'],
    }),
    removeDoctorProcedure: builder.mutation({
      query: ({ doctorId, procedureId }) => ({
        url: `appointments/doctors/${doctorId}/procedures/${procedureId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Procedures'], // Автоматично оновить список на екрані!
    }),
    createAppointment: builder.mutation({
      query: (newAppointment) => ({
        url: 'appointments',
        method: 'POST',
        body: newAppointment,
      }),
      invalidatesTags: ['Schedule'], 
    }),
    updateAppointment: builder.mutation({
      query: ({ id, data }) => ({
        url: `appointments/${id}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: ['Schedule'], 
    }),
    startAppointment: builder.mutation({
      query: (id) => ({
        url: `appointments/${id}/start`, // Перевір, чи такий маршрут у контролері
        method: 'PATCH',
      }),
    }),
    cancelAppointment: builder.mutation({
      query: (id) => ({
        url: `appointments/${id}/cancel`,
        method: 'PATCH',
      }),
    }),
    getDoctorSchedule: builder.query({
      query: ({ doctorId, date }) => `/appointments/doctor/${doctorId}?date=${date}`,
      providesTags: ['Schedule'], 
    }),
    getProcedureCategories: builder.query({
      query: () => '/appointments/categories/all',
    }),
    getDoctorWeeklySchedule: builder.query({
      query: (doctorId) => `/appointments/doctor/${doctorId}/weekly`,
      providesTags: ['Schedule'], 
    }),
    getRooms: builder.query({
      query: (clinicId) => {
        if (clinicId) return `/appointments/rooms/all?clinicId=${clinicId}`;
        return '/appointments/rooms/all';
      },
    }),
    updateDoctorSchedule: builder.mutation({
      query: ({ doctorId, data }) => ({
        url: `/appointments/doctor/${doctorId}/schedule`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: ['Schedule'], 
    }),

    getAvailableProcedures: builder.query({
      query: (doctorId) => `appointments/doctors/${doctorId}/procedures/available`,
      providesTags: ['AvailableProcedures'],
    }),
    addProceduresToDoctor: builder.mutation({
      query: ({ doctorId, procedureIds }) => ({
        url: `appointments/doctors/${doctorId}/procedures`,
        method: 'POST',
        body: { procedureIds },
      }),
      // Оновлюємо обидва списки після успішного додавання
      invalidatesTags: ['Procedures', 'AvailableProcedures'],
    }),
    getSessionData: builder.query({
      query: (bookingId) => `appointments/session/${bookingId}`,
      providesTags: ['Session'],
    }),
    getAppointmentDetails: builder.query({
      query: (bookingId) => `appointments/session/${bookingId}/details`,
      providesTags: ['Session'],
    }),
    getInvoices: builder.query({
      query: ({ clinicId, startDate, endDate }) => {
        const params = new URLSearchParams();
        if (clinicId) params.append('clinicId', clinicId);
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        return `invoices/all?${params.toString()}`;
      },
      providesTags: ['Invoices'],
    }),
    getPaymentMethods: builder.query({
      query: () => 'invoices/payment-methods',
    }),
    payInvoice: builder.mutation({
      query: ({ appointmentId, paymentMethodId }) => ({
        url: 'invoices/pay',
        method: 'POST',
        body: { appointmentId, paymentMethodId },
      }),
      invalidatesTags: ['Invoices', 'Schedule'],
    }),
    completeSession: builder.mutation({
      query: ({ appointmentId, data }) => ({
        url: `appointments/session/${appointmentId}/complete`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Schedule', 'Session'], 
    }),

    // ========================
    //   INVENTORY
    // ========================
    getInventoryStock: builder.query({
      query: ({
        clinicId,
        page = 1,
        limit = 10,
        search = '',
        stockMin,
        stockMax,
        categoryId,
        manufacturer,
      } = {}) => {
        const params = new URLSearchParams();
        if (clinicId !== undefined && clinicId !== null) params.append('clinicId', clinicId);
        params.append('page', page);
        params.append('limit', limit);
        if (search) params.append('search', search);
        if (stockMin !== undefined && stockMin !== null && stockMin !== '') params.append('stockMin', stockMin);
        if (stockMax !== undefined && stockMax !== null && stockMax !== '') params.append('stockMax', stockMax);
        if (categoryId) params.append('categoryId', categoryId);
        if (manufacturer) params.append('manufacturer', manufacturer);
        return `inventory/stock?${params.toString()}`;
      },
      providesTags: ['Inventory', 'InventoryStock'],
    }),
    getInventoryCategories: builder.query({
      query: () => 'inventory/categories',
    }),
    getInventoryManufacturers: builder.query({
      query: () => 'inventory/manufacturers',
    }),
    getInventoryPackagingTypes: builder.query({
      query: () => 'inventory/packaging-types',
    }),
    getInventoryBaseUnits: builder.query({
      query: () => 'inventory/base-units',
    }),
    createMaterial: builder.mutation({
      query: (data) => ({
        url: 'inventory/materials',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Inventory', 'InventoryStock'],
    }),
    updateMaterial: builder.mutation({
      query: ({ id, data }) => ({
        url: `inventory/materials/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: ['Inventory', 'InventoryStock'],
    }),
    deleteMaterial: builder.mutation({
      query: (id) => ({
        url: `inventory/materials/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Inventory', 'InventoryStock'],
    }),

    // ========================
    //   SUPPLY
    // ========================
    getSupplyRequests: builder.query({
      query: ({
        clinicId,
        page = 1,
        limit = 12,
        supplierId,
        statusId,
        statusIds,
        startDate,
        endDate,
        sortBy,
        order,
      } = {}) => {
        const params = new URLSearchParams();
        if (clinicId !== undefined && clinicId !== null) params.append('clinicId', clinicId);
        params.append('page', page);
        params.append('limit', limit);
        if (supplierId) params.append('supplierId', supplierId);
        if (statusId) params.append('statusId', statusId);
        if (Array.isArray(statusIds) && statusIds.length > 0) {
          params.append('statusIds', statusIds.join(','));
        }
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        if (sortBy) params.append('sortBy', sortBy);
        if (order) params.append('order', order);
        return `supply/requests?${params.toString()}`;
      },
      providesTags: ['SupplyRequests'],
    }),
    getSupplyRequestDetails: builder.query({
      query: (id) => `supply/requests/${id}/details`,
      providesTags: (result, error, id) => [{ type: 'SupplyRequestDetails', id }],
    }),
    getSupplySuppliers: builder.query({
      query: () => 'supply/suppliers',
    }),
    getSupplyStatuses: builder.query({
      query: () => 'supply/statuses',
    }),
    getSupplyClinics: builder.query({
      query: () => 'supply/clinics',
    }),
    searchSupplyMaterials: builder.query({
      query: (q = '') => `supply/materials/search?q=${encodeURIComponent(q)}`,
    }),
    createSupplyRequest: builder.mutation({
      query: (data) => ({
        url: 'supply/requests',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['SupplyRequests'],
    }),
    updateSupplyRequest: builder.mutation({
      query: ({ id, data }) => ({
        url: `supply/requests/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: (result, error, arg) => [
        'SupplyRequests',
        { type: 'SupplyRequestDetails', id: arg?.id },
      ],
    }),
    cancelSupplyRequest: builder.mutation({
      query: (id) => ({
        url: `supply/requests/${id}/cancel`,
        method: 'PATCH',
      }),
      invalidatesTags: (result, error, id) => [
        'SupplyRequests',
        { type: 'SupplyRequestDetails', id },
      ],
    }),
    createSupplyDelivery: builder.mutation({
      query: (data) => ({
        url: 'supply/deliveries',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, arg) => [
        'SupplyRequests',
        'InventoryStock',
        { type: 'SupplyRequestDetails', id: arg?.supplyRequestId },
      ],
    }),
    updateSupplyDelivery: builder.mutation({
      query: ({ id, data }) => ({
        url: `supply/deliveries/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: (result, error, arg) => [
        'SupplyRequests',
        'InventoryStock',
        ...(arg?.supplyRequestId
          ? [{ type: 'SupplyRequestDetails', id: arg.supplyRequestId }]
          : []),
      ],
    }),
    deleteSupplyDelivery: builder.mutation({
      query: ({ id }) => ({
        url: `supply/deliveries/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, arg) => [
        'SupplyRequests',
        'InventoryStock',
        ...(arg?.supplyRequestId
          ? [{ type: 'SupplyRequestDetails', id: arg.supplyRequestId }]
          : []),
      ],
    }),

    // ========================
    //   PATIENT PROFILE
    // ========================
    getPatientSummary: builder.query({
      query: ({ id, clinicId, role, callerDoctorId } = {}) => {
        const params = new URLSearchParams();
        if (clinicId) params.append('clinicId', clinicId);
        if (role) params.append('role', role);
        if (callerDoctorId) params.append('callerDoctorId', callerDoctorId);
        const qs = params.toString();
        return `patients/${id}/summary${qs ? `?${qs}` : ''}`;
      },
      providesTags: (result, error, arg) => [{ type: 'PatientSummary', id: arg?.id }],
    }),
    // ========================
    //   DOCTOR — SELF
    // ========================
    // Resolves the currently logged-in doctor by verifying the Firebase
    // ID token server-side. Requires an active Firebase session in
    // Redux (`auth.token`); the `prepareHeaders` hook attaches it.
    getMyDoctorProfile: builder.query({
      query: () => 'doctors/me',
      providesTags: ['MyDoctorProfile'],
    }),

    // ========================
    //   SYSTEM USERS
    // ========================
    getSystemUsers: builder.query({
      query: ({ search, role, clinicId } = {}) => {
        const params = new URLSearchParams();
        if (search) params.append('search', search);
        if (role) params.append('role', role);
        if (clinicId) params.append('clinicId', clinicId);
        const qs = params.toString();
        return `users${qs ? `?${qs}` : ''}`;
      },
      providesTags: ['SystemUsers'],
    }),

    // Lookups for the Create-User wizard.
    getSpecializations: builder.query({
      query: () => 'users/specializations',
    }),
    getAllProcedures: builder.query({
      query: (q = '') => `users/procedures${q ? `?q=${encodeURIComponent(q)}` : ''}`,
    }),

    // Single create-user endpoint covering Firebase Auth + Firestore doc
    // + (when role === 'Doctor') SQL Doctor/Schedule/Procedures.
    createUser: builder.mutation({
      query: (payload) => ({
        url: 'users',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: ['SystemUsers'],
    }),

    // Prefill data for the edit-user wizard.
    getUserDetails: builder.query({
      query: (uid) => `users/${uid}`,
      providesTags: (result, error, uid) => [{ type: 'SystemUsers', id: uid }],
    }),

    // Universal edit (Firebase Auth + Firestore + SQL for doctors).
    updateUser: builder.mutation({
      query: ({ uid, ...payload }) => ({
        url: `users/${uid}`,
        method: 'PUT',
        body: payload,
      }),
      // Schedule cache must clear too: changing a doctor's shifts
      // alters the daily/weekly grids on /schedule.
      invalidatesTags: ['SystemUsers', 'Schedule', 'MyDoctorProfile'],
    }),

    // Universal delete with self-deletion guard (server-side).
    deleteUser: builder.mutation({
      query: (uid) => ({
        url: `users/${uid}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['SystemUsers', 'Schedule', 'MyDoctorProfile'],
    }),

    getPatientVisits: builder.query({
      query: ({
        id,
        clinicId,
        startDate,
        endDate,
        statusId,
        doctorId,
        minAmount,
        maxAmount,
        role,
        callerDoctorId,
      } = {}) => {
        const params = new URLSearchParams();
        if (clinicId) params.append('clinicId', clinicId);
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        if (statusId) params.append('statusId', statusId);
        if (doctorId) params.append('doctorId', doctorId);
        if (minAmount !== undefined && minAmount !== null && minAmount !== '') {
          params.append('minAmount', minAmount);
        }
        if (maxAmount !== undefined && maxAmount !== null && maxAmount !== '') {
          params.append('maxAmount', maxAmount);
        }
        if (role) params.append('role', role);
        if (callerDoctorId) params.append('callerDoctorId', callerDoctorId);
        const qs = params.toString();
        return `patients/${id}/visits${qs ? `?${qs}` : ''}`;
      },
      providesTags: (result, error, arg) => [{ type: 'PatientVisits', id: arg?.id }],
    }),

    // ================================================================
    // CLINICS DIRECTORY (read-only for now)
    // ================================================================

    // Grid cards: name, address, city, phone, room count.
    getClinicsDirectory: builder.query({
      query: () => 'clinics',
      providesTags: (result) =>
        result
          ? [
              ...result.map((c) => ({ type: 'Clinics', id: c.id })),
              { type: 'Clinics', id: 'LIST' },
            ]
          : [{ type: 'Clinics', id: 'LIST' }],
    }),

    // Paginated staff list scoped to one clinic. `role` is optional —
    // when present the backend filters down to that role only.
    getClinicStaff: builder.query({
      query: ({ clinicId, page = 1, limit = 10, role } = {}) => {
        const params = new URLSearchParams();
        params.append('page', page);
        params.append('limit', limit);
        if (role) params.append('role', role);
        return `clinics/${clinicId}/staff?${params.toString()}`;
      },
      providesTags: (result, error, arg) => [
        { type: 'ClinicStaff', id: arg?.clinicId },
      ],
    }),

    // Always-7-days schedule (Mon → Sun).
    getClinicSchedule: builder.query({
      query: (clinicId) => `clinics/${clinicId}/schedule`,
      providesTags: (result, error, clinicId) => [
        { type: 'ClinicSchedule', id: clinicId },
      ],
    }),

    // Paginated rooms list scoped to one clinic.
    getClinicRooms: builder.query({
      query: ({ clinicId, page = 1, limit = 10 } = {}) => {
        const params = new URLSearchParams();
        params.append('page', page);
        params.append('limit', limit);
        return `clinics/${clinicId}/rooms?${params.toString()}`;
      },
      providesTags: (result, error, arg) => [
        { type: 'ClinicRooms', id: arg?.clinicId },
      ],
    }),

    // Country → Cities tree for the cascading dropdowns in the modal.
    getClinicLocations: builder.query({
      query: () => 'clinics/locations',
    }),

    // Pool of unassigned Firestore users available for the
    // "Assign existing employee" modal. Tagged with `SystemUsers`
    // so a successful assign-mutation refreshes the dropdown.
    getAssignableUsers: builder.query({
      query: ({ search, role, excludeClinicId } = {}) => {
        const params = new URLSearchParams();
        if (search) params.append('search', search);
        if (role) params.append('role', role);
        if (excludeClinicId != null && excludeClinicId !== '') {
          params.append('excludeClinicId', excludeClinicId);
        }
        const qs = params.toString();
        return `clinics/assignable-users${qs ? `?${qs}` : ''}`;
      },
      providesTags: ['SystemUsers'],
    }),

    // Create / Update / Delete clinic. All three invalidate the
    // Clinics LIST tag so the grid refetches automatically.
    createClinic: builder.mutation({
      query: (body) => ({ url: 'clinics', method: 'POST', body }),
      invalidatesTags: [{ type: 'Clinics', id: 'LIST' }],
    }),
    updateClinic: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `clinics/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (result, error, arg) => [
        { type: 'Clinics', id: 'LIST' },
        { type: 'Clinics', id: arg?.id },
      ],
    }),
    deleteClinic: builder.mutation({
      query: (id) => ({ url: `clinics/${id}`, method: 'DELETE' }),
      invalidatesTags: (result, error, id) => [
        { type: 'Clinics', id: 'LIST' },
        { type: 'Clinics', id },
      ],
    }),

    // ---- Staff: unassign a user from this clinic (no account delete). ----
    // Doctor branch wipes DoctorSchedules so the daily/weekly grids
    // change too — invalidate Schedule + the staff list + the
    // schedule of the clinic itself.
    unassignStaff: builder.mutation({
      query: ({ clinicId, uid }) => ({
        url: `clinics/${clinicId}/staff/${encodeURIComponent(uid)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, arg) => [
        { type: 'ClinicStaff', id: arg?.clinicId },
        { type: 'ClinicSchedule', id: arg?.clinicId },
        'SystemUsers',
        'Schedule',
      ],
    }),

    // Assign an *existing* system user to this clinic. Doctors must
    // also pick a Room (validated by the backend). Invalidates the
    // clinic staff list + global SystemUsers cache so the user
    // disappears from the "unassigned" pool elsewhere in the app.
    assignUserToClinic: builder.mutation({
      query: ({ clinicId, userId, roomId }) => ({
        url: `clinics/${clinicId}/assign-staff`,
        method: 'POST',
        body: { userId, roomId: roomId ?? null },
      }),
      invalidatesTags: (result, error, arg) => [
        { type: 'ClinicStaff', id: arg?.clinicId },
        { type: 'ClinicRooms', id: arg?.clinicId },
        { type: 'ClinicSchedule', id: arg?.clinicId },
        'SystemUsers',
        'Schedule',
      ],
    }),

    // ---- Rooms (clinic-scoped CRUD). ----
    // Each mutation invalidates the rooms list of the parent clinic
    // and the Clinics LIST tag so the room counter on the cards
    // refreshes too.
    createRoom: builder.mutation({
      query: ({ clinicId, ...body }) => ({
        url: `clinics/${clinicId}/rooms`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (result, error, arg) => [
        { type: 'ClinicRooms', id: arg?.clinicId },
        { type: 'Clinics', id: 'LIST' },
      ],
    }),
    updateRoom: builder.mutation({
      query: ({ clinicId, roomId, ...body }) => ({
        url: `clinics/${clinicId}/rooms/${roomId}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (result, error, arg) => [
        { type: 'ClinicRooms', id: arg?.clinicId },
      ],
    }),
    deleteRoom: builder.mutation({
      query: ({ clinicId, roomId }) => ({
        url: `clinics/${clinicId}/rooms/${roomId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, arg) => [
        { type: 'ClinicRooms', id: arg?.clinicId },
        { type: 'Clinics', id: 'LIST' },
      ],
    }),

    // ---- Clinic schedule: full replace with boundary validation. ----
    updateClinicSchedule: builder.mutation({
      query: ({ clinicId, days }) => ({
        url: `clinics/${clinicId}/schedule`,
        method: 'PATCH',
        body: { days },
      }),
      invalidatesTags: (result, error, arg) => [
        { type: 'ClinicSchedule', id: arg?.clinicId },
        { type: 'Clinics', id: 'LIST' },
      ],
    }),

    // ================================================================
    // DICTIONARIES (system constants — Довідники системи)
    // ================================================================
    // Generic CRUD against `/dictionaries/:entity`. Each cache entry
    // is tagged with `{ type: 'Dictionary', id: <entity> }` so a
    // mutation on one dictionary doesn't blow away unrelated caches.
    // Cross-dictionary FK dropdowns (e.g. Cities → Country) work via
    // separate query subscriptions on the consumer component.
    getDictionary: builder.query({
      query: (entity) => `dictionaries/${entity}`,
      providesTags: (result, error, entity) => [
        { type: 'Dictionary', id: entity },
      ],
    }),
    createDictionaryItem: builder.mutation({
      query: ({ entity, data }) => ({
        url: `dictionaries/${entity}`,
        method: 'POST',
        body: data,
      }),
      // Invalidate the dictionary itself + every dictionary that uses
      // it as an FK source. We don't know the dependents from the FE,
      // so we invalidate the full set conservatively. A cheap fix
      // since these payloads are small.
      invalidatesTags: (result, error, arg) => [
        { type: 'Dictionary', id: arg?.entity },
        { type: 'Dictionary', id: 'ALL' },
      ],
    }),
    updateDictionaryItem: builder.mutation({
      query: ({ entity, id, data }) => ({
        url: `dictionaries/${entity}/${id}`,
        method: 'PUT',
        body: data,
      }),
      // Optimistic patch: merge `data` into the cached row immediately
      // so the inline-edit UI snaps shut without waiting on the
      // round-trip. If the server rejects (FK violation, validation,
      // 405 read-only), `patchResult.undo()` rolls the cache back and
      // the section's error banner surfaces the message. Once the
      // request settles, `invalidatesTags` re-fetches authoritative
      // data — important for FK columns where the patch can't know
      // the new `<labelKey>` (e.g. countryName) without a server hop.
      async onQueryStarted({ entity, id, data }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData('getDictionary', entity, (draft) => {
            const target = draft?.items?.find((r) => r.id === id);
            if (target) Object.assign(target, data);
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
      invalidatesTags: (result, error, arg) => [
        { type: 'Dictionary', id: arg?.entity },
        { type: 'Dictionary', id: 'ALL' },
      ],
    }),
    // ---- Bulk import / export ----
    // Export: forces RTK Query into a custom `responseHandler` that
    // returns the raw CSV string (the default JSON parser would
    // choke). The component triggers a `Blob` download from the
    // returned string. Not cached (`keepUnusedDataFor: 0`) because
    // CSV exports should always reflect the latest server state.
    exportDictionaryCsv: builder.query({
      query: (entity) => ({
        url: `dictionaries/${entity}/export.csv`,
        responseHandler: (response) => response.text(),
        cache: 'no-cache',
      }),
      keepUnusedDataFor: 0,
    }),
    // ---- Analytics dashboard ----
    // Single round-trip that returns KPIs + chart data. Cache key
    // includes both `period` and `clinicId` so switching the header
    // controls produces a fresh request without invalidating other
    // tag-based caches (this endpoint is read-only and ephemeral).
    getAnalyticsDashboard: builder.query({
      query: ({ period = '12m', clinicId = null } = {}) => {
        const params = new URLSearchParams();
        params.set('period', period);
        if (clinicId != null && clinicId !== '') params.set('clinicId', String(clinicId));
        return `analytics/dashboard?${params.toString()}`;
      },
      // Short keepUnusedDataFor — analytics is time-sensitive but
      // we still want quick re-toggling between period buttons to
      // hit the cache.
      keepUnusedDataFor: 60,
    }),

    // ---- Filter-driven dashboards (Dashboard A / B) ----
    // Both endpoints share the same filter contract; only the FE
    // routes them to different sub-views.
    getCancellationsAnalytics: builder.query({
      query: (filters = {}) => `analytics/cancellations?${buildAnalyticsQs(filters)}`,
      providesTags: ['AnalyticsData'],
      keepUnusedDataFor: 60,
    }),
    getSupplyAnalytics: builder.query({
      query: (filters = {}) => `analytics/supply?${buildAnalyticsQs(filters)}`,
      providesTags: ['AnalyticsData'],
      keepUnusedDataFor: 60,
    }),
    getAnalyticsFilterOptions: builder.query({
      query: () => 'analytics/filter-options',
      keepUnusedDataFor: 600, // dimensions change rarely
    }),

    // ---- ETL trigger / status ----
    // The status endpoint exposes a single `Etl` cache tag. The run
    // mutation invalidates it so the FE label refreshes automatically
    // on success — and we also invalidate the two dashboard caches
    // because their underlying DWH rows have just changed.
    getEtlStatus: builder.query({
      query: () => 'analytics/etl/status',
      providesTags: ['Etl'],
      keepUnusedDataFor: 60,
    }),
    runEtl: builder.mutation({
      query: () => ({ url: 'analytics/etl/run', method: 'POST' }),
      // Invalidating both tags forces an automatic refetch of the
      // "last updated" label AND of any visible dashboard data — so
      // the user sees fresh numbers without manually re-applying
      // filters. RTK Query handles the dedup if multiple components
      // are subscribed to the same query key.
      invalidatesTags: ['Etl', 'AnalyticsData'],
    }),

    importDictionary: builder.mutation({
      query: ({ entity, rows }) => ({
        url: `dictionaries/${entity}/import`,
        method: 'POST',
        body: { rows },
      }),
      invalidatesTags: (result, error, arg) => [
        { type: 'Dictionary', id: arg?.entity },
        { type: 'Dictionary', id: 'ALL' },
        // Procedures share a separate cache key in the grouped view.
        ...(arg?.entity === 'procedures'
          ? [{ type: 'Dictionary', id: 'procedures' }, 'DoctorProcedures']
          : []),
      ],
    }),

    deleteDictionaryItem: builder.mutation({
      query: ({ entity, id }) => ({
        url: `dictionaries/${entity}/${id}`,
        method: 'DELETE',
      }),
      // Optimistic remove: drop the row from the cached list. If the
      // server returns the FK-guard 400 ("in use by …"), undo() puts
      // it back so the user can see what happened.
      async onQueryStarted({ entity, id }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData('getDictionary', entity, (draft) => {
            if (!draft?.items) return;
            draft.items = draft.items.filter((r) => r.id !== id);
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
      invalidatesTags: (result, error, arg) => [
        { type: 'Dictionary', id: arg?.entity },
        { type: 'Dictionary', id: 'ALL' },
      ],
    }),

    // ---- Procedures (special: grouped read + dedicated CUD). ----
    getProceduresGrouped: builder.query({
      query: () => 'dictionaries/procedures-grouped',
      providesTags: [{ type: 'Dictionary', id: 'procedures' }],
    }),
    createProcedure: builder.mutation({
      query: (data) => ({
        url: 'dictionaries/procedures',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: [
        { type: 'Dictionary', id: 'procedures' },
        // The doctor-profile and appointment-creation flows use
        // procedure data; clear those caches too.
        'DoctorProcedures',
      ],
    }),
    updateProcedure: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `dictionaries/procedures/${id}`,
        method: 'PUT',
        body: data,
      }),
      // Optimistic patch over the grouped cache. We update the
      // procedure in-place inside its current group; if the user
      // actually moved it to another category we leave the
      // re-grouping to the server-driven refetch (cleaner than
      // splice-and-stitch on the FE, and the latency is invisible
      // because the row stays visible the whole time).
      async onQueryStarted({ id, ...data }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData(
            'getProceduresGrouped',
            undefined,
            (draft) => {
              if (!draft?.groups) return;
              for (const g of draft.groups) {
                const target = g.items.find((p) => p.id === id);
                if (target) {
                  Object.assign(target, data);
                  return;
                }
              }
            },
          ),
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
      invalidatesTags: [
        { type: 'Dictionary', id: 'procedures' },
        'DoctorProcedures',
      ],
    }),
    deleteProcedure: builder.mutation({
      query: (id) => ({
        url: `dictionaries/procedures/${id}`,
        method: 'DELETE',
      }),
      // Optimistic remove from whichever group owns the procedure;
      // also decrement the group's `count` badge so the accordion
      // header stays in sync.
      async onQueryStarted(id, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData(
            'getProceduresGrouped',
            undefined,
            (draft) => {
              if (!draft?.groups) return;
              for (const g of draft.groups) {
                const before = g.items.length;
                g.items = g.items.filter((p) => p.id !== id);
                if (g.items.length !== before) {
                  g.count = g.items.length;
                  return;
                }
              }
            },
          ),
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
      invalidatesTags: [
        { type: 'Dictionary', id: 'procedures' },
        'DoctorProcedures',
      ],
    }),

  }),
});

export const {
  useGetPatientsQuery,
  useGetDailyScheduleQuery,
  useSearchPatientsQuery,
  useGetDoctorProceduresQuery,
  useCreateAppointmentMutation,
  useUpdateAppointmentMutation,
  useStartAppointmentMutation,
  useCancelAppointmentMutation,
  useGetDoctorScheduleQuery,
  useGetProcedureCategoriesQuery,
  useGetDoctorWeeklyScheduleQuery,
  useGetRoomsQuery,
  useUpdateDoctorScheduleMutation,
  useRemoveDoctorProcedureMutation,
  useGetAvailableProceduresQuery,
  useAddProceduresToDoctorMutation,
  useGetSessionDataQuery,
  useGetAppointmentDetailsQuery,
  useLazyGetAppointmentDetailsQuery,
  useCompleteSessionMutation,
  useGetInvoicesQuery,
  useGetPaymentMethodsQuery,
  usePayInvoiceMutation,
  useGetPatientsRegistryQuery,
  useCreatePatientMutation,
  useUpdatePatientMutation,
  useDeletePatientMutation,
  useGetInventoryStockQuery,
  useGetInventoryCategoriesQuery,
  useGetInventoryManufacturersQuery,
  useGetInventoryPackagingTypesQuery,
  useGetInventoryBaseUnitsQuery,
  useCreateMaterialMutation,
  useUpdateMaterialMutation,
  useDeleteMaterialMutation,
  useGetSupplyRequestsQuery,
  useGetSupplyRequestDetailsQuery,
  useGetSupplySuppliersQuery,
  useGetSupplyStatusesQuery,
  useGetSupplyClinicsQuery,
  useSearchSupplyMaterialsQuery,
  useLazySearchSupplyMaterialsQuery,
  useCreateSupplyRequestMutation,
  useUpdateSupplyRequestMutation,
  useCancelSupplyRequestMutation,
  useCreateSupplyDeliveryMutation,
  useUpdateSupplyDeliveryMutation,
  useDeleteSupplyDeliveryMutation,
  useGetPatientSummaryQuery,
  useGetPatientVisitsQuery,
  useGetSystemUsersQuery,
  useGetMyDoctorProfileQuery,
  useGetSpecializationsQuery,
  useGetAllProceduresQuery,
  useLazyGetAllProceduresQuery,
  useCreateUserMutation,
  useGetUserDetailsQuery,
  useLazyGetUserDetailsQuery,
  useUpdateUserMutation,
  useDeleteUserMutation,
  // Clinics directory (read-only)
  useGetClinicsDirectoryQuery,
  useGetClinicStaffQuery,
  useGetClinicScheduleQuery,
  useGetClinicRoomsQuery,
  useGetAssignableUsersQuery,
  // Clinics directory (CUD)
  useGetClinicLocationsQuery,
  useCreateClinicMutation,
  useUpdateClinicMutation,
  useDeleteClinicMutation,
  // Clinic sub-views (Staff unassign, Rooms CRUD, Schedule update)
  useUnassignStaffMutation,
  useAssignUserToClinicMutation,
  useCreateRoomMutation,
  useUpdateRoomMutation,
  useDeleteRoomMutation,
  useUpdateClinicScheduleMutation,
  // Dictionaries (Довідники системи)
  useGetDictionaryQuery,
  useCreateDictionaryItemMutation,
  useUpdateDictionaryItemMutation,
  useDeleteDictionaryItemMutation,
  useLazyExportDictionaryCsvQuery,
  useImportDictionaryMutation,
  // Analytics
  useGetAnalyticsDashboardQuery,
  useGetCancellationsAnalyticsQuery,
  useGetSupplyAnalyticsQuery,
  useGetAnalyticsFilterOptionsQuery,
  useGetEtlStatusQuery,
  useRunEtlMutation,
  useGetProceduresGroupedQuery,
  useCreateProcedureMutation,
  useUpdateProcedureMutation,
  useDeleteProcedureMutation,
} = apiSlice;