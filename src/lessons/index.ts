import type { SavedPage } from '../core/cache'
import { buildLesson, type Band, type Lesson } from './build'
import { SCIENCE_LESSONS } from './data/sciences'
import { SOCIAL_LESSONS } from './data/socials'
import { LANGUAGE_LESSONS } from './data/languages'
import { MORE_LESSONS } from './data/more'

export { BAND_LABEL, type Band, type Lesson } from './build'

/** Ready-made lessons. Original study notes that follow topics commonly taught in Indian schools (CBSE/NCERT-style); not a replacement for the textbook. */
export const LESSONS: Lesson[] = [...MORE_LESSONS, ...SCIENCE_LESSONS, ...SOCIAL_LESSONS, ...LANGUAGE_LESSONS].map(buildLesson)

/** Subjects in a sensible school order. */
const ORDER = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Environmental Studies', 'History', 'Geography', 'Civics', 'Economics', 'English', 'Hindi', 'Computer Science', 'Health and Nutrition']

export const SUBJECTS: string[] = [...new Set(LESSONS.map((l) => l.subject))].sort((a, b) => {
  const ia = ORDER.indexOf(a)
  const ib = ORDER.indexOf(b)
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
})

export interface LessonFilter {
  subject?: string | null
  band?: Band | null
  query?: string
}

/** Filter by subject, level band and a search word (matches title, subject, class and key terms). */
export function filterLessons(lessons: Lesson[], f: LessonFilter): Lesson[] {
  const q = (f.query ?? '').trim().toLowerCase()
  return lessons.filter((l) => {
    if (f.subject && l.subject !== f.subject) return false
    if (f.band && l.band !== f.band) return false
    if (!q) return true
    const hay = [l.title, l.subject, l.level, ...l.model.keyTerms.map((k) => k.term)].join(' ').toLowerCase()
    return q.split(/\s+/).every((word) => hay.includes(word))
  })
}

/** A lesson opened like a scanned page, so every mode works on it and progress is remembered per lesson. */
export function lessonToPage(l: Lesson): SavedPage {
  return { id: `lesson-${l.id}`, savedAt: Date.now(), model: l.model }
}
