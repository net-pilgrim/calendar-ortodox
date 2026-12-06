export type FeastRank = 'red-cross' | 'black-cross' | 'simple';

export type FastingType = 'none' | 'strict' | 'oil-wine' | 'fish' | 'dairy' | 'fast-free';

export type IconCategory = 'lord' | 'theotokos' | 'cross' | 'apostle' | 'hierarch' | 'martyr' | 'venerable' | 'archangel' | 'prophet' | 'default';

export interface FixedFeast {
  month: number;
  day: number;
  title: string;
  rank: FeastRank;
  icon?: string;
  category?: IconCategory;
  fastingOverride?: FastingType;
  note?: string;
}

export interface MovableFeast {
  offset: number;
  title: string;
  rank: FeastRank;
  icon?: string;
  category?: IconCategory;
  fastingOverride?: FastingType;
  note?: string;
}

export interface LocaleConfig {
  code: string;
  name: string;
  nativeName: string;
  calendarStyle: 'revised-julian' | 'julian';
  timezone: string;
  labels: {
    redCross: string;
    blackCross: string;
    fasting: Record<FastingType, string>;
    feedTitle: string;
    feedTitleMajor: string;
    subscribeIos: string;
    subscribeAndroid: string;
    downloadIcs: string;
    todaySaint: string;
  };
  fixedFeasts: FixedFeast[];
  movableFeasts: MovableFeast[];
}

export interface CalendarDay {
  date: string;
  year: number;
  month: number;
  day: number;
  weekday: number;
  title: string;
  allTitles: string[];
  rank: FeastRank;
  fasting: FastingType;
  fastingLabel: string;
  iconSlug: string;
  category: IconCategory;
  note?: string;
  isMovable: boolean;
  imageUrl?: string;
  iconPageUrl?: string;
  sourceUrl?: string;
}

export interface DayOverride {
  date?: string;
  title?: string;
  allTitles?: string[];
  imageUrl?: string;
  rank?: FeastRank;
  fastingLabel?: string;
  fasting?: FastingType;
  note?: string;
  saintTitle?: string;
  iconPageUrl?: string;
  sourceUrl?: string;
}

export interface YearOverrideFile {
  source: string;
  locale: string;
  year: number;
  fetchedAt: string;
  days: Record<string, DayOverride>;
}

export interface IconManifestEntry {
  slug: string;
  label: string;
  monogram: string;
  category: IconCategory;
  externalUrl?: string;
}
