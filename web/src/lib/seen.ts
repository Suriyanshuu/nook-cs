import { persisted } from './store'

// Keep in step with CHANGELOG-FOR-LEARNERS.md (README §6: every UI change gets a plain-language note).
export const latestChange = {
  version: '1.2',
  lines: [
    'Most lessons now have a diagram, a flow chart or a table that shows the idea.',
    'Every diagram has a caption and a text description for screen readers.',
    'Some worked examples have a table that shows the values at each step.',
  ],
}

/** Which one-time notes the learner has seen. A first visit counts as having seen the current change note. */
export const seenStore = persisted<{ howItWorks: boolean; changes: string }>('calmcs.seen', { howItWorks: false, changes: '' })
if (!seenStore.get().changes) seenStore.set({ ...seenStore.get(), changes: latestChange.version })
