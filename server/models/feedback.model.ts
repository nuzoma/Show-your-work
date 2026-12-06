import type { Feedback } from '../../src/types';
import type { StoreData } from '../db/store';

export type { Feedback, FeedbackMark, FeedbackPin, FeedbackReport } from '../../src/types';

/** Data access for the `feedback` collection of the store (newest first). */
export const FeedbackModel = {
  all(store: StoreData): Feedback[] {
    return store.feedback;
  },

  findById(store: StoreData, id: string | undefined): Feedback | undefined {
    return store.feedback.find((f) => f.id === id);
  },

  /** Adds feedback items to the front of the list. */
  prepend(store: StoreData, ...items: Feedback[]): void {
    store.feedback.unshift(...items);
  },
};
