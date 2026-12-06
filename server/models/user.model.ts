import type { User } from '../../src/types';
import type { StoreData } from '../db/store';

export type { User } from '../../src/types';

/** Data access for the `users` collection of the store. */
export const UserModel = {
  all(store: StoreData): User[] {
    return store.users;
  },

  count(store: StoreData): number {
    return store.users.length;
  },

  findById(store: StoreData, id: string | undefined): User | undefined {
    return store.users.find((u) => u.id === id);
  },

  /** Case-insensitive lookup by display name. */
  findByName(store: StoreData, name: string): User | undefined {
    const needle = name.toLowerCase();
    return store.users.find((u) => u.name.toLowerCase() === needle);
  },

  exists(store: StoreData, id: string | undefined): boolean {
    return store.users.some((u) => u.id === id);
  },

  idSet(store: StoreData): Set<string> {
    return new Set(store.users.map((u) => u.id));
  },

  insert(store: StoreData, user: User): User {
    store.users.push(user);
    return user;
  },
};
