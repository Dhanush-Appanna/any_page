/**
 * Facts about the lesson library that the home page shows. They live here, apart from the lessons themselves,
 * so the home page does not have to download and process every lesson just to print a few numbers.
 * tests/lessons.test.ts checks these against the real library, so adding a lesson without updating this fails the tests.
 */
export const LESSON_COUNT = 15

/** In school order. */
export const LESSON_SUBJECTS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Environmental Studies',
  'History',
  'Geography',
  'Civics',
  'Economics',
  'English',
  'Hindi',
  'Computer Science',
  'Health and Nutrition',
] as const

export const LESSON_CLASS_RANGE = { min: 5, max: 9 }
