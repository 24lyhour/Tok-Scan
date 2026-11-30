/** Menu limits (Module 8 — menus with schedules, decided 2026-11-30). Plain data. */
export const MENU_FIELD_LIMITS = { name: 40 } as const

/** "All day" = always on; "timed" = on the chosen days between opens and closes */
export const MENU_SCHEDULES = ['allDay', 'timed'] as const
export type MenuScheduleType = (typeof MENU_SCHEDULES)[number]
