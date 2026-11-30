/**
 * A "5-4-3-2-1" grounding exercise: noticing things around you, one sense at a time. It is widely used in schools and
 * counselling to help with anxious or overwhelmed moments. The evidence is mainly from practice rather than trials,
 * so it is offered as one option among others, never pushed, and it is not therapy.
 *
 * Every step offers another sense too, so it works for students who are blind, deaf or sensitive to smells,
 * and the student moves on only when they choose (there is no timer).
 */
export interface GroundingStep {
  count: number
  text: string
}

export const GROUNDING_STEPS: GroundingStep[] = [
  { count: 5, text: 'Notice 5 things you can see. Or, if you prefer, 5 things you can touch.' },
  { count: 4, text: 'Notice 4 things you can feel, like your feet on the floor or the chair under you.' },
  { count: 3, text: 'Notice 3 things you can hear. Or 3 things you can feel moving, like your breathing.' },
  { count: 2, text: 'Notice 2 things you can smell. Or think of 2 things you like.' },
  { count: 1, text: 'Notice 1 slow breath in and out. Or think of 1 thing you are looking forward to.' },
]
