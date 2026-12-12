export interface AppUser {
  id: number;
  email: string;
  name: string;
  role: string;
  image?: string;
  ownKhataBookOnly?: boolean;
} 