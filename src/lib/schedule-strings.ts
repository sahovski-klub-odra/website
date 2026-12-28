import { useTranslations, locales, type Lang } from '../i18n/ui';
import type { ScheduleStrings } from './schedule-render';

const SCHEDULE_EN: Record<string, string> = {
  'Šahovska škola – mlađa skupina': 'Chess school – younger group',
  'Šahovska škola – starija skupina': 'Chess school – older group',
  'Šahovska škola - mlađa skupina': 'Chess school – younger group',
  'Šahovska škola - starija skupina': 'Chess school – older group',
  'Mlađa skupina': 'Younger group',
  'Starija skupina': 'Older group',
  'Zimska pauza': 'Winter break',
  'Ljetna pauza': 'Summer break',
  'Praznik': 'Public holiday',
  'Blagdan': 'Holiday',
  'Društveni dom Mala Mlaka': 'Mala Mlaka community centre',
};

export function scheduleStrings(lang: Lang): ScheduleStrings {
  const t = useTranslations(lang);
  const fmt = new Intl.DateTimeFormat(locales[lang], { weekday: 'short', timeZone: 'UTC' });
  // 2024-01-01 was a Monday
  const weekdaysShort = Array.from({ length: 7 }, (_, i) => fmt.format(new Date(Date.UTC(2024, 0, 1 + i))));
  return {
    lang,
    locale: locales[lang],
    status: {
      scheduled: t('schedule.status.scheduled'),
      cancelled: t('schedule.status.cancelled'),
      rescheduled: t('schedule.status.rescheduled'),
      pending: t('schedule.status.pending'),
    },
    none: t('schedule.none'),
    empty: t('schedule.empty'),
    group: t('schedule.group'),
    coach: t('schedule.coach'),
    time: t('schedule.time'),
    newTerm: t('schedule.newTerm'),
    movedFrom: t('schedule.movedFrom'),
    prevMonth: t('schedule.prevMonth'),
    nextMonth: t('schedule.nextMonth'),
    nextHeld: t('schedule.nextHeld'),
    offNote: t('schedule.offNote'),
    weekdaysShort,
    // the schedule data is entered in Croatian in the CMS; known phrases are shown in English on /en/
    dict: lang === 'en' ? SCHEDULE_EN : undefined,
  };
}
