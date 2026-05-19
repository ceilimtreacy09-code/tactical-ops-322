// Simple in-memory onboarding flow state (resets per session, written to backend in final step)
export type OnboardingDraft = {
  codename?: string;
  age?: number;
  height_cm?: number;
  weight_kg?: number;
  fitness_level?: string;
  goal?: string;
  doctrine?: string;
  commander?: string;
};

let draft: OnboardingDraft = {};

export const onboardingStore = {
  get: () => draft,
  set: (patch: Partial<OnboardingDraft>) => {
    draft = { ...draft, ...patch };
  },
  reset: () => {
    draft = {};
  },
};
