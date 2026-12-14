package nutrilog.steps;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/**
 * Turns the phone's step sensor, which only counts up from the last restart, into steps per day.
 * Used when Health Connect has nothing. Plain Java, so it can be tested without a phone.
 */
final class Tally {
    long counter = -1, at; // last sensor value and when it was read
    LocalDate day;
    long today, yesterday;

    void read(long value, long now, long sinceBoot, ZoneId zone) {
        LocalDate date = Instant.ofEpochMilli(now).atZone(zone).toLocalDate();
        if (day == null) day = date;
        long fresh = counter < 0 ? 0 : value < counter || now - sinceBoot > at + 60000 ? value : value - counter;
        if (date.isAfter(day)) {
            long midnight = date.atStartOfDay(zone).toInstant().toEpochMilli();
            boolean next = day.plusDays(1).equals(date);
            // Steps taken across midnight are shared out by time.
            double before = now > at && midnight > at ? (double) (midnight - at) / (now - at) : 0;
            long old = next ? Math.round(fresh * before) : 0;
            yesterday = next ? today + old : 0;
            today = next ? fresh - old : Math.min(fresh, Math.round(fresh * (double) (now - midnight) / Math.max(1, now - at)));
            day = date;
        } else today += fresh;
        counter = value;
        at = now;
    }
}
