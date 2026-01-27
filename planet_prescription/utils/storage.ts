
import { MedicineAnalysis } from '../types';

export interface UserProfile {
  name: string;
  phone: string;
  age: string;
  gender: string;
  city: string;
  pincode: string;
  joinDate: string;
  password?: string;
}

export interface AgentProfile {
    name: string;
    phone: string;
    vehicleId: string;
    password?: string;
    joinDate: string;
}

export interface AdminProfile {
    name: string;
    email: string;
    password?: string;
    joinDate: string;
}


export interface StoredPickup {
  id: string;
  medicineName: string;
  pickupDate: string;
  timeSlot: string;
  status: string;
  riskLevel: string;
  timestamp: string;
}

// Generic Helpers
const getStorageItem = <T>(key: string, defaultValue: T): T => {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch (e) {
    console.error(`Error reading ${key}`, e);
    return defaultValue;
  }
};

const setStorageItem = <T>(key: string, value: T): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`Error writing ${key}`, e);
  }
};

// User Profiles
export const getUserProfiles = () => getStorageItem<UserProfile[]>('userProfiles', []);
export const addUserProfile = (profile: UserProfile) => {
    const profiles = getUserProfiles();
    // Check for duplicates
    if (profiles.find(p => p.phone === profile.phone)) {
        return { success: false, message: 'User with this phone number already exists.' };
    }
    setStorageItem('userProfiles', [...profiles, profile]);
    return { success: true };
};

export const getUserProfile = () => {
    return getActiveUser() as UserProfile | null;
}

export const saveUserProfile = (updatedProfile: UserProfile) => {
    const profiles = getUserProfiles();
    const updatedProfiles = profiles.map(p => p.phone === updatedProfile.phone ? updatedProfile : p);
    setStorageItem('userProfiles', updatedProfiles);
    setActiveUser(updatedProfile);
}


// Agent Profiles
export const getAgentProfiles = () => getStorageItem<AgentProfile[]>('agentProfiles', []);
export const addAgentProfile = (profile: AgentProfile) => {
    const profiles = getAgentProfiles();
    if (profiles.find(p => p.phone === profile.phone)) {
        return { success: false, message: 'Agent with this phone number already exists.' };
    }
    setStorageItem('agentProfiles', [...profiles, profile]);
    return { success: true };
};

export const getAgentProfile = () => {
    return getActiveUser() as AgentProfile | null;
}

// Admin Profiles
export const getAdminProfiles = () => getStorageItem<AdminProfile[]>('adminProfiles', []);
export const addAdminProfile = (profile: AdminProfile) => {
    const profiles = getAdminProfiles();
    if (profiles.find(p => p.email === profile.email)) {
        return { success: false, message: 'Admin with this email already exists.' };
    }
    setStorageItem('adminProfiles', [...profiles, profile]);
return { success: true };
};


// Pickups
export const getUserPickups = () => getStorageItem<StoredPickup[]>('userPickups', []);
export const saveUserPickup = (pickup: StoredPickup) => {
  const pickups = getUserPickups();
  const updatedPickups = [pickup, ...pickups];
  setStorageItem('userPickups', updatedPickups);
  incrementLifetimeUsage();
  return updatedPickups;
};

// Usage Stats
export const getLifetimeUsage = () => {
  const val = localStorage.getItem('lifetimeUsage');
  return val ? parseInt(val, 10) : 0;
};

export const incrementLifetimeUsage = () => {
  const current = getLifetimeUsage();
  localStorage.setItem('lifetimeUsage', (current + 1).toString());
};

// active user
export const setActiveUser = (user: UserProfile | AgentProfile | AdminProfile | null) => {
    setStorageItem('activeUser', user);
}

export const getActiveUser = () => {
    return getStorageItem<UserProfile | AgentProfile | AdminProfile | null>('activeUser', null);
}
