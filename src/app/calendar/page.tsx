
import Link from "next/link";
import Navbar from "@/app/components/Navbar";
import { ensureApplicationUser } from "@/lib/user";
import { prisma } from "@/lib/prisma";
import { UserRole } from "@prisma/client";

type CalendarPageProps = {
  searchParams: Promise<{
    month?: string;
  }>;
};

export default async function CalendarPage({
  searchParams,
}: CalendarPageProps) {
  const user = await ensureApplicationUser();

  // Use the current UTC month unless a valid month is requested.
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth();

  const { month: monthParam } = await searchParams;
  const match =
    typeof monthParam === "string"
      ? /^(\d{4})-(0[1-9]|1[0-2])$/.exec(monthParam)
      : null;

  const requestedYear = match ? Number(match[1]) : currentYear;
  const requestedMonth = match ? Number(match[2]) - 1 : currentMonth;

  const validYear =
    requestedYear >= 1900 && requestedYear <= 2100;

  const year = validYear ? requestedYear : currentYear;
  const month = validYear ? requestedMonth : currentMonth;

  // Retrieve only this student's attendance within their organization.
  const attendance =
    user.role === UserRole.STUDENT && user.adminId
      ? await prisma.attendanceRecord.findMany({
          where: {
            studentId: user.id,
            session: {
              course: {
                instructor: {
                  adminId: user.adminId,
                },
              },
            },
          },
          include: {
            session: {
              include: {
                course: true,
              },
            },
          },
          orderBy: {
            verifiedAt: "desc",
          },
        })
      : [];

  // Calculate the calendar dimensions.
  const firstDay = new Date(Date.UTC(year, month, 1));
  const daysInMonth = new Date(
    Date.UTC(year, month + 1, 0),
  ).getUTCDate();

  // Monday is the first weekday in this calendar.
  const leadingDays = (firstDay.getUTCDay() + 6) % 7;

  const totalCells =
    Math.ceil((leadingDays + daysInMonth) / 7) * 7;

  const calendarCells = Array.from(
    { length: totalCells },
    (_, index) => {
      const day = index - leadingDays + 1;

      return day >= 1 && day <= daysInMonth ? day : null;
    },
  );

  // Count attendance records for each calendar date.
  const attendanceByDate = new Map<string, number>();

  for (const record of attendance) {
    const dateKey = record.verifiedAt.toISOString().slice(0, 10);

    attendanceByDate.set(
      dateKey,
      (attendanceByDate.get(dateKey) ?? 0) + 1,
    );
  }

  const monthLabel = firstDay.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  // Calculate previous and next months.
  const previousMonth = new Date(
    Date.UTC(year, month - 1, 1),
  );

  const nextMonth = new Date(
    Date.UTC(year, month + 1, 1),
  );

  const formatMonthParam = (date: Date) =>
    `${date.getUTCFullYear()}-${String(
      date.getUTCMonth() + 1,
    ).padStart(2, "0")}`;

  const previousMonthParam = formatMonthParam(previousMonth);
  const nextMonthParam = formatMonthParam(nextMonth);

  return (
    <div className="min-h-screen bg-black text-white">
      <Navbar />

      <main className="mx-auto max-w-7xl p-8">
        <h1 className="text-3xl font-bold">Calendar</h1>

        <p className="mt-2 text-gray-400">
          Attendance activity by date
        </p>

        {/* Calendar */}
        <section className="mt-10 border border-gray-700 p-6">
          <div className="flex items-center justify-between gap-4">
            <Link
              href={`/calendar?month=${previousMonthParam}`}
              className="rounded border border-gray-700 px-4 py-2 hover:bg-gray-800"
              aria-label="Previous month"
            >
              ← Previous
            </Link>

            <h2 className="text-xl font-bold">
              {monthLabel}
            </h2>

            <Link
              href={`/calendar?month=${nextMonthParam}`}
              className="rounded border border-gray-700 px-4 py-2 hover:bg-gray-800"
              aria-label="Next month"
            >
              Next →
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-7 border-l border-t border-gray-700">
            {[
              "MON",
              "TUE",
              "WED",
              "THU",
              "FRI",
              "SAT",
              "SUN",
            ].map((day) => (
              <div
                key={day}
                className="border-b border-r border-gray-700 p-3 text-center text-sm font-bold"
              >
                {day}
              </div>
            ))}

            {calendarCells.map((day, index) => {
              if (day === null) {
                return (
                  <div
                    key={`empty-${index}`}
                    className="min-h-24 border-b border-r border-gray-700 bg-gray-950"
                  />
                );
              }

              const dateKey = [
                year,
                String(month + 1).padStart(2, "0"),
                String(day).padStart(2, "0"),
              ].join("-");

              const attendanceCount =
                attendanceByDate.get(dateKey) ?? 0;

              const isToday =
                year === currentYear &&
                month === currentMonth &&
                day === now.getUTCDate();

              return (
                <div
                  key={dateKey}
                  className={`min-h-24 border-b border-r border-gray-700 p-3 ${
                    isToday ? "bg-gray-800" : ""
                  }`}
                >
                  <span
                    className={`text-sm ${
                      isToday ? "font-bold text-blue-400" : ""
                    }`}
                  >
                    {day}
                  </span>

                  {attendanceCount > 0 && (
                    <div className="mt-2 rounded bg-green-900/50 p-1 text-xs text-green-300">
                      {attendanceCount} attendance
                      {attendanceCount > 1 ? "s" : ""}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center gap-2 text-sm text-gray-400">
            <span className="h-3 w-3 rounded bg-green-900" />
            Attendance recorded
          </div>
        </section>

        {/* Attendance activity */}
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-bold">
            Attendance Activity
          </h2>

          <div className="overflow-x-auto border border-gray-700">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-700">
                  <th className="p-4">Date</th>
                  <th className="p-4">Subject</th>
                  <th className="p-4">Course Code</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>

              <tbody>
                {attendance.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="p-6 text-center text-gray-400"
                    >
                      No attendance records.
                    </td>
                  </tr>
                ) : (
                  attendance.map((record) => (
                    <tr
                      key={record.id}
                      className="border-b border-gray-800"
                    >
                      <td className="p-4">
                        {record.verifiedAt.toLocaleDateString()}
                      </td>

                      <td className="p-4">
                        {record.session.course.name}
                      </td>

                      <td className="p-4">
                        {record.session.course.code}
                      </td>

                      <td className="p-4 text-green-400">
                        PRESENT
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
