import {
  isValidAbsoluteDate,
  isValidHour,
  isValidWeekdayName,
  startsWithAbsoluteDate,
} from './utils.js';

import type {
  AbsoluteDate,
  FromHourPlus,
  Hour,
  HourGroup,
  HourRange,
  OpeningHoursArray,
} from './types.js';

function toHourGroup(hourRange: HourRange): HourGroup | null {
  if (hourRange === 'off') {
    return null;
  }

  if (hourRange === 'open' || hourRange === '00:00-24:00') {
    return {
      from: '00:00',
      to: '24:00',
    };
  }

  if (hourRange.endsWith('+')) {
    const from = (hourRange as FromHourPlus).slice(0, -1) as Hour;

    if (!isValidHour(from)) {
      throw new Error(`Invalid hour range: ${hourRange}`);
    }

    const fromWithLeadingZero = from.padStart(5, '0') as Hour;

    return { from: fromWithLeadingZero, to: null };
  }

  const [from, to] = hourRange.split('-') as [Hour, Hour];

  if (!isValidHour(from) || !isValidHour(to)) {
    throw new Error(`Invalid hour range: ${hourRange}`);
  }

  const fromWithLeadingZero = from.padStart(5, '0') as Hour;
  const toWithLeadingZero = to.padStart(5, '0') as Hour;

  return { from: fromWithLeadingZero, to: toWithLeadingZero };
}

const absoluteDateRangePattern = /^([A-Z][a-z]{2}\s+\d+)(?:-([A-Z][a-z]{2}\s+\d+))?$/;

// Matches hour start patterns like " 09:00", " off", or " open"
const hourStartPattern = /\s+(\d{1,2}:\d{2}|off|open)/;

function parseAbsoluteDateRange(range: string): [AbsoluteDate, AbsoluteDate] {
  const match = range.match(absoluteDateRangePattern);

  const fromDate = match?.[1];
  const toDate = match?.[2] ?? fromDate;

  if (!isValidAbsoluteDate(fromDate) || !isValidAbsoluteDate(toDate)) {
    throw new Error(`Invalid absolute date range: ${range}`);
  }

  return [fromDate, toDate];
}

function splitAbsoluteDayGroup(dayGroup: string): [string, string?] {
  const match = dayGroup.match(hourStartPattern);

  if (match) {
    const hourStartIndex = match.index as number;
    return [dayGroup.slice(0, hourStartIndex), dayGroup.slice(hourStartIndex).trim()];
  }

  return [dayGroup, undefined];
}

function parseHourGroups(joinedHourRanges?: string): HourGroup[] {
  if (!joinedHourRanges) {
    return [{ from: '00:00', to: '24:00' }];
  }

  const hourRanges = joinedHourRanges.split(/,\s*/) as HourRange[];

  return hourRanges.map(toHourGroup).filter(Boolean) as HourGroup[];
}

function getOpeningHours(openingHoursString: '' | 'off'): null;
function getOpeningHours(openingHoursString: string): OpeningHoursArray;
function getOpeningHours(openingHoursString: string): OpeningHoursArray | null {
  if (typeof openingHoursString === 'undefined' || openingHoursString === null) {
    throw new Error('openingHoursString is required');
  }

  if (openingHoursString === '' || openingHoursString === 'off') {
    return null;
  }

  if (openingHoursString === '24/7' || openingHoursString === 'open') {
    openingHoursString = 'Mo-Su 00:00-24:00';
  }

  const dayGroups = openingHoursString.split(/;\s*/);

  const openingHoursArray: OpeningHoursArray = [];

  dayGroups.filter(Boolean).forEach((dayGroup) => {
    if (dayGroup === '24/7' || dayGroup === 'open') {
      dayGroup = 'Mo-Su 00:00-24:00';
    }

    // If day group starts with a valid hour range, prepend with 'Mo-Su'
    if (dayGroup.startsWith('off') || dayGroup.startsWith('open') || dayGroup.match(/^\d/)) {
      dayGroup = `Mo-Su ${dayGroup}`;
    }

    // Check if this is an absolute date range (e.g., "Jan 26" or "Jan 26-Feb 14")
    if (startsWithAbsoluteDate(dayGroup)) {
      const [joinedWeekdayRanges, joinedHourRanges] = splitAbsoluteDayGroup(dayGroup);

      const [fromDate, toDate] = parseAbsoluteDateRange(joinedWeekdayRanges);

      openingHoursArray.push({
        from: fromDate,
        to: toDate,
        hours: parseHourGroups(joinedHourRanges),
      });
    } else {
      // Handle recurring weekday ranges
      const [joinedDayRanges, joinedHourRanges] = dayGroup.split(/\b\s+/) as [string, string?];

      const weekdayRanges = joinedDayRanges.split(/,\s*/);

      for (const weekdayRange of weekdayRanges) {
        const [fromWeekday, toWeekday = fromWeekday] = weekdayRange.split('-');

        if (!isValidWeekdayName(fromWeekday) || !isValidWeekdayName(toWeekday)) {
          throw new Error(`Invalid weekday range: ${weekdayRange}`);
        }

        openingHoursArray.push({
          from: fromWeekday,
          to: toWeekday,
          hours: parseHourGroups(joinedHourRanges),
        });
      }
    }
  });

  return openingHoursArray;
}

export default getOpeningHours;
