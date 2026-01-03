// api.js - Corrected version

const API_BASE_URL = process.env.REACT_APP_API_URL || "";

const api = {
  // Authentication
  auth: {
    login: async (username, password) => {
      try {
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ username, password }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Login failed');
        }

        return await response.json();
      } catch (error) {
        console.error('Login error:', error);
        throw error;
      }
    },

    logout: async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/auth/logout`, {
          method: 'POST',
        });
        return await response.json();
      } catch (error) {
        console.error('Logout error:', error);
        throw error;
      }
    },
  },

  // Medications
  medications: {
    getAll: async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/medications`);
        if (!response.ok) {
          throw new Error('Failed to fetch medications');
        }
        return await response.json();
      } catch (error) {
        console.error('Error fetching medications:', error);
        throw error;
      }
    },

    addCustom: async (drugName, instruction, activeIngredient, internationalCode, requiresExpiryDate) => {
      try {
        const response = await fetch(`${API_BASE_URL}/medications/custom`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            DrugName: drugName,
            Instruction: instruction,
            active_ingredient: activeIngredient,
            InternationalCode: internationalCode,
            requires_expiry_date: requiresExpiryDate
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to add custom medication');
        }

        return await response.json();
      } catch (error) {
        console.error('Error adding custom medication:', error);
        throw error;
      }
    },

    update: async (drugId, data) => {
      try {
        const response = await fetch(`${API_BASE_URL}/medications/${drugId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(data),
        });

        if (!response.ok) {
          throw new Error('Failed to update medication');
        }

        return await response.json();
      } catch (error) {
        console.error('Error updating medication:', error);
        throw error;
      }
    },

    delete: async (drugId) => {
      try {
        const response = await fetch(`${API_BASE_URL}/medications/${drugId}`, {
          method: 'DELETE',
        });

        if (!response.ok) {
          throw new Error('Failed to delete medication');
        }

        return await response.json();
      } catch (error) {
        console.error('Error deleting medication:', error);
        throw error;
      }
    },
  },

  // Patients
  patients: {
    search: async (patientId, year) => {
      try {
        const response = await fetch(`${API_BASE_URL}/patients/search?patientId=${patientId}&year=${year}`);
        if (!response.ok) {
          throw new Error('Patient not found');
        }
        return await response.json();
      } catch (error) {
        console.error('Error searching patient:', error);
        throw error;
      }
    },

    getAll: async (page = 1, limit = 20, search = '') => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/patients?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}`
        );
        if (!response.ok) {
          throw new Error('Failed to fetch patients');
        }
        return await response.json();
      } catch (error) {
        console.error('Error fetching patients:', error);
        throw error;
      }
    },

    add: async (patientId, year, patientName, nationalId = null) => {
      try {
        const response = await fetch(`${API_BASE_URL}/patients`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            PatientID: patientId,
            Year: year,
            PatientName: patientName,
            NationalID: nationalId,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to add patient');
        }

        return await response.json();
      } catch (error) {
        console.error('Error adding patient:', error);
        throw error;
      }
    },

    update: async (patientId, year, patientName, nationalId = null) => {
      try {
        const response = await fetch(`${API_BASE_URL}/patients/${patientId}/${year}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            PatientName: patientName,
            NationalID: nationalId,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to update patient');
        }

        return await response.json();
      } catch (error) {
        console.error('Error updating patient:', error);
        throw error;
      }
    },

    delete: async (patientId, year) => {
      try {
        const response = await fetch(`${API_BASE_URL}/patients/${patientId}/${year}`, {
          method: 'DELETE',
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to delete patient');
        }

        return await response.json();
      } catch (error) {
        console.error('Error deleting patient:', error);
        throw error;
      }
    },
  },

  // Medication Groups
  medicationGroups: {
    getAll: async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/medication-groups`);
        if (!response.ok) {
          throw new Error('Failed to fetch medication groups');
        }
        return await response.json();
      } catch (error) {
        console.error('Error fetching medication groups:', error);
        throw error;
      }
    },

    getDetails: async (groupId) => {
      try {
        const response = await fetch(`${API_BASE_URL}/medication-groups/${groupId}`);
        if (!response.ok) {
          throw new Error('Failed to fetch group details');
        }
        return await response.json();
      } catch (error) {
        console.error('Error fetching group details:', error);
        throw error;
      }
    },

    create: async (groupName, description, drugs) => {
      try {
        const response = await fetch(`${API_BASE_URL}/medication-groups`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            groupName,
            description,
            drugs,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to create medication group');
        }

        return await response.json();
      } catch (error) {
        console.error('Error creating medication group:', error);
        throw error;
      }
    },

    update: async (groupId, groupName, description, drugs) => {
      try {
        const response = await fetch(`${API_BASE_URL}/medication-groups/${groupId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            groupName,
            description,
            drugs,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to update medication group');
        }

        return await response.json();
      } catch (error) {
        console.error('Error updating medication group:', error);
        throw error;
      }
    },

    delete: async (groupId) => {
      try {
        const response = await fetch(`${API_BASE_URL}/medication-groups/${groupId}`, {
          method: 'DELETE',
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to delete medication group');
        }

        return await response.json();
      } catch (error) {
        console.error('Error deleting medication group:', error);
        throw error;
      }
    },
  },

  // Admin functions
  admin: {
    getUsers: async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/users`);
        if (!response.ok) {
          throw new Error('Failed to fetch users');
        }
        return await response.json();
      } catch (error) {
        console.error('Error fetching users:', error);
        throw error;
      }
    },

    addUser: async (username, password, fullName, accessLevel = 'user', isActive = true) => {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/users`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            username,
            password,
            fullName,
            accessLevel,
            isActive,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to add user');
        }

        return await response.json();
      } catch (error) {
        console.error('Error adding user:', error);
        throw error;
      }
    },

    updateUser: async (userId, username, fullName, accessLevel, isActive, password) => {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/users/${userId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            username,
            fullName,
            accessLevel,
            isActive,
            password: password || undefined,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to update user');
        }

        return await response.json();
      } catch (error) {
        console.error('Error updating user:', error);
        throw error;
      }
    },

    deleteUser: async (userId) => {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/users/${userId}`, {
          method: 'DELETE',
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to delete user');
        }

        return await response.json();
      } catch (error) {
        console.error('Error deleting user:', error);
        throw error;
      }
    },

    getStatistics: async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/statistics`);
        if (!response.ok) {
          throw new Error('Failed to fetch statistics');
        }
        return await response.json();
      } catch (error) {
        console.error('Error fetching statistics:', error);
        throw error;
      }
    },

    getAuditLogs: async (page = 1, limit = 50) => {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/audit-logs?page=${page}&limit=${limit}`);
        if (!response.ok) {
          throw new Error('Failed to fetch audit logs');
        }
        return await response.json();
      } catch (error) {
        console.error('Error fetching audit logs:', error);
        throw error;
      }
    },
  },

  // Audit logs
  audit: {
    logPrint: async (printData) => {
      try {
        const response = await fetch(`${API_BASE_URL}/audit/print`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(printData),
        });

        if (!response.ok) {
          console.warn('Failed to log print, but continuing...');
          return { success: false, message: 'Logging failed but operation continued' };
        }

        return await response.json();
      } catch (error) {
        console.warn('Error logging print, but continuing:', error);
        return { success: false, message: 'Logging failed but operation continued' };
      }
    },

    getLogs: async (page = 1, limit = 100) => {
      try {
        const response = await fetch(`${API_BASE_URL}/audit/logs?page=${page}&limit=${limit}`);
        if (!response.ok) {
          throw new Error('Failed to fetch audit logs');
        }
        return await response.json();
      } catch (error) {
        console.error('Error fetching audit logs:', error);
        throw error;
      }
    },
  },
};

export default api;