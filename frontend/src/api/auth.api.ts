import { apiClient } from './client';
import { User } from '../types/api';

interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: Pick<User, 'id' | 'email' | 'role'>;
}

export async function loginRequest(email: string, password: string) {
  const response = await apiClient.post<{ data: LoginResponse }>('/auth/login', {
    email,
    password,
  });
  return response.data.data;
}

export async function logoutRequest(refreshToken: string) {
  await apiClient.post('/auth/logout', { refreshToken });
}

export interface RegisterPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  birthDate?: string;
}

export async function registerRequest(payload: RegisterPayload) {
  const response = await apiClient.post<{ data: LoginResponse }>('/auth/register', payload);
  return response.data.data;
}
