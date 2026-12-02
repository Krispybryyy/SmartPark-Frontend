import assert from "node:assert/strict";
import { AxiosError, AxiosHeaders } from "axios";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  isGregorianLeapYear,
  getDaysInMonth,
  getManilaNowParts,
  addManilaCalendarMonths,
  buildManilaIsoInstant,
  validateManilaTarget,
  getDefaultManilaTarget,
  formatManilaDateLabel,
  formatManilaTime12h,
  formatManilaRequestedDateTime,
} from "../src/lib/manilaTime.ts";
import {
  buildPredictionQueryString,
  parsePredictionApiError,
} from "../src/lib/predictionClientHelpers.ts";
import {
  PredictionErrorAlert,
  DemandBadge,
  ReliabilityBadge,
  UtilizationProgressBar,
} from "../src/components/prediction/PredictionUI.tsx";

let total = 0;
let passed = 0;
let failed = 0;

function check(cond: boolean, name: string, detail?: string) {
  total++;
  if (cond) {
    passed++;
    console.log(`  ✓ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ✗ FAIL: ${name}${detail ? ` -> ${detail}` : ""}`);
  }
}

function makeAxiosError(status: number | null, data?: unknown): AxiosError {
  const err = new AxiosError(
    status ? `Request failed with status code ${status}` : "Network Error",
    status ? "ERR_BAD_REQUEST" : "ERR_NETWORK"
  );
  if (status !== null) {
    err.response = {
      status,
      statusText: "Error",
      headers: new AxiosHeaders(),
      config: { headers: new AxiosHeaders() },
      data,
    };
  }
  return err;
}

async function run() {
  console.log("===============================================================");
  console.log(` SMARTPARK FRONTEND UNIT & CONTRACT SUITE (TZ=${process.env.TZ || "default"})`);
  console.log("===============================================================\n");

  console.log("--- 1. GREGORIAN LEAP YEAR & CALENDAR DAYS ---");
  check(isGregorianLeapYear(2028) === true, "1.1 2028 is leap year");
  check(isGregorianLeapYear(2024) === true, "1.2 2024 is leap year");
  check(isGregorianLeapYear(2000) === true, "1.3 2000 is leap year (divisible by 400)");
  check(isGregorianLeapYear(1900) === false, "1.4 1900 is not leap year (divisible by 100)");
  check(isGregorianLeapYear(2026) === false, "1.5 2026 is not leap year");
  check(getDaysInMonth(2026, 2) === 28, "1.6 Feb 2026 has 28 days");
  check(getDaysInMonth(2028, 2) === 29, "1.7 Feb 2028 has 29 days");
  check(getDaysInMonth(2026, 4) === 30, "1.8 Apr 2026 has 30 days");
  check(getDaysInMonth(2026, 13) === 0, "1.9 Month 13 has 0 days");

  console.log("\n--- 2. ASIA/MANILA TIMEZONE EXTRACTION & INSTANT BUILDING ---");
  const crossDayUtc = new Date("2026-12-04T18:30:00.000Z");
  const mp = getManilaNowParts(crossDayUtc);
  check(mp.dateKey === "2026-12-05", "2.1 Cross-midnight UTC resolves to Dec 5 in Manila", mp.dateKey);
  check(mp.timeKey === "02:30", "2.2 Cross-midnight UTC resolves to 02:30 in Manila", mp.timeKey);

  const iso = buildManilaIsoInstant("2026-12-05", "10:00");
  check(iso === "2026-12-05T10:00:00+08:00", "2.3 buildManilaIsoInstant appends explicit +08:00", iso);
  check(
    new Date(iso).toISOString() === "2026-12-05T02:00:00.000Z",
    "2.4 2026-12-05T10:00:00+08:00 resolves to exact UTC instant 2026-12-05T02:00:00.000Z"
  );

  const jan31_2027 = addManilaCalendarMonths(new Date("2027-01-31T04:00:00Z"), 1);
  check(jan31_2027.dateKey === "2027-02-28", "2.5 Month-end clamp Jan 31 -> Feb 28 (2027)");

  const jan31_2028 = addManilaCalendarMonths(new Date("2028-01-31T04:00:00Z"), 1);
  check(jan31_2028.dateKey === "2028-02-29", "2.6 Leap year month-end clamp Jan 31 -> Feb 29 (2028)");

  console.log("\n--- 3. MANILA TARGET VALIDATION (CALENDAR, CLOCK, PAST, HORIZON) ---");
  const refNow = new Date("2026-12-03T10:00:00+08:00");

  const validRes = validateManilaTarget("2026-12-05", "10:00", refNow);
  check(validRes.isValid === true, "3.1 Valid future Manila date/time passes");
  check(validRes.isoInstant === "2026-12-05T10:00:00+08:00", "3.2 Validated instant has +08:00");

  const invFeb29 = validateManilaTarget("2026-02-29", "10:00", new Date("2026-02-01T00:00:00+08:00"));
  check(invFeb29.isValid === false && invFeb29.errorType === "INVALID_DATE", "3.3 2026-02-29 rejected as INVALID_DATE");

  const validLeap2028 = validateManilaTarget("2028-02-29", "10:00", new Date("2028-02-01T00:00:00+08:00"));
  check(validLeap2028.isValid === true, "3.4 2028-02-29 accepted as valid leap-year date within Feb 2028 horizon");

  const leapTooFar2026 = validateManilaTarget("2028-02-29", "10:00", refNow);
  check(
    leapTooFar2026.isValid === false && leapTooFar2026.errorType === "HORIZON_EXCEEDED",
    "3.5 2028-02-29 from Dec 2026 rejected as HORIZON_EXCEEDED (not INVALID_DATE)"
  );

  const invApr31 = validateManilaTarget("2026-04-31", "10:00", refNow);
  check(invApr31.isValid === false && invApr31.errorType === "INVALID_DATE", "3.6 2026-04-31 rejected as INVALID_DATE");

  const invMonth13 = validateManilaTarget("2026-13-05", "10:00", refNow);
  check(invMonth13.isValid === false && invMonth13.errorType === "INVALID_DATE", "3.7 2026-13-05 rejected as INVALID_DATE");

  const invTime24 = validateManilaTarget("2026-12-05", "24:00", refNow);
  check(invTime24.isValid === false && invTime24.errorType === "INVALID_TIME", "3.8 24:00 rejected as INVALID_TIME");

  const pastSameDay = validateManilaTarget("2026-12-03", "09:30", refNow);
  check(pastSameDay.isValid === false && pastSameDay.errorType === "PAST_TIME", "3.9 Earlier same-day Manila time rejected as PAST_TIME");

  const pastPrevDay = validateManilaTarget("2026-12-02", "15:00", refNow);
  check(pastPrevDay.isValid === false && pastPrevDay.errorType === "PAST_TIME", "3.10 Previous calendar day rejected as PAST_TIME");

  const horizonOk = validateManilaTarget("2027-01-03", "23:59", refNow);
  check(horizonOk.isValid === true, "3.11 Exact 1-calendar-month end-of-day boundary passes");

  const horizonOver = validateManilaTarget("2027-01-04", "00:00", refNow);
  check(
    horizonOver.isValid === false && horizonOver.errorType === "HORIZON_EXCEEDED",
    "3.12 Beyond 1-calendar-month boundary rejected as HORIZON_EXCEEDED"
  );

  console.log("\n--- 4. DEFAULT TARGET & MANILA FORMATTING ---");
  const earlyDefault = getDefaultManilaTarget(new Date("2026-12-03T04:15:00+08:00"));
  check(earlyDefault.date === "2026-12-03" && earlyDefault.time === "08:00", "4.1 Early AM default is 08:00 same day");

  const afternoonDefault = getDefaultManilaTarget(new Date("2026-12-03T13:25:00+08:00"));
  check(afternoonDefault.date === "2026-12-03" && afternoonDefault.time === "14:00", "4.2 Afternoon default is next whole hour");

  const nightDefault = getDefaultManilaTarget(new Date("2026-12-03T21:10:00+08:00"));
  check(nightDefault.date === "2026-12-04" && nightDefault.time === "09:00", "4.3 Late night default rolls to next Manila morning 09:00");

  check(formatManilaDateLabel("2026-12-05") === "Dec 05, 2026", "4.4 Date label formats without timezone shift");
  check(formatManilaTime12h("14:00") === "2:00 PM", "4.5 24h 14:00 formats as 2:00 PM");
  check(formatManilaRequestedDateTime("2026-12-05 10:00") === "Dec 05, 2026 • 10:00 AM", "4.6 Requested timestamp formats cleanly");

  console.log("\n--- 5. URL QUERY SERIALIZATION & API ERROR PARSING ---");
  const queryStr = buildPredictionQueryString(iso, "CAR");
  check(queryStr === "targetDateTime=2026-12-05T10%3A00%3A00%2B08%3A00&vehicleType=CAR", "5.1 buildPredictionQueryString encodes +08:00 as %2B08%3A00", queryStr);
  check(!queryStr.includes(" "), "5.2 Query string contains zero spaces");

  const err400Horizon = parsePredictionApiError(
    makeAxiosError(400, { success: false, message: "Target timestamp exceeds the maximum 1 calendar month horizon" })
  );
  check(err400Horizon.kind === "HORIZON_EXCEEDED", "5.3 400 horizon message mapped to HORIZON_EXCEEDED");

  const err400Past = parsePredictionApiError(
    makeAxiosError(400, { success: false, message: "Target timestamp cannot be in the past" })
  );
  check(err400Past.kind === "PAST_TIME", "5.4 400 past message mapped to PAST_TIME");

  const err400Cal = parsePredictionApiError(
    makeAxiosError(400, { success: false, message: "Invalid calendar day" })
  );
  check(err400Cal.kind === "VALIDATION_ERROR", "5.5 400 validation message mapped to VALIDATION_ERROR");

  const err401 = parsePredictionApiError(makeAxiosError(401, { success: false, message: "Unauthorized" }));
  check(err401.kind === "AUTH_ERROR", "5.6 401 mapped to AUTH_ERROR");

  const err403 = parsePredictionApiError(makeAxiosError(403, { success: false, message: "Forbidden" }));
  check(err403.kind === "FORBIDDEN", "5.7 403 mapped to FORBIDDEN");

  const err404 = parsePredictionApiError(
    makeAxiosError(404, { success: false, message: "Insufficient historical data: No actual or simulated records" })
  );
  check(err404.kind === "INSUFFICIENT_DATA", "5.8 404 mapped to INSUFFICIENT_DATA");

  const errNet = parsePredictionApiError(makeAxiosError(null));
  check(errNet.kind === "NETWORK_ERROR", "5.9 Missing response mapped to NETWORK_ERROR");

  const err500 = parsePredictionApiError(makeAxiosError(500, { message: "Prisma internal error" }));
  check(
    err500.kind === "SERVER_ERROR" && !err500.message.includes("Prisma"),
    "5.10 500 error masks internal backend details"
  );

  console.log("\n--- 6. COMPONENT RENDER VERIFICATION (REACT SERVER MARKUP) ---");
  const err404Markup = renderToStaticMarkup(
    React.createElement(PredictionErrorAlert, { error: err404 })
  );
  check(err404Markup.includes("Insufficient Historical Data"), "6.1 Insufficient data alert renders cleanly");
  check(!err404Markup.includes("0 vehicles"), "6.2 Insufficient data alert never renders misleading 0 vehicles");

  const errHorizonMarkup = renderToStaticMarkup(
    React.createElement(PredictionErrorAlert, { error: err400Horizon })
  );
  check(errHorizonMarkup.includes("Forecast Horizon Exceeded"), "6.3 Horizon exceeded alert renders cleanly");

  const errAuthMarkup = renderToStaticMarkup(
    React.createElement(PredictionErrorAlert, { error: err401, onSignIn: () => {} })
  );
  check(errAuthMarkup.includes("Sign In Again"), "6.4 Auth 401 alert renders Sign In button");

  const errNetMarkup = renderToStaticMarkup(
    React.createElement(PredictionErrorAlert, { error: errNet, onRetry: () => {} })
  );
  check(errNetMarkup.includes("Try Again"), "6.5 Network error alert renders Try Again retry button");

  const badgeCritical = renderToStaticMarkup(React.createElement(DemandBadge, { level: "CRITICAL" }));
  check(badgeCritical.includes("Critical Demand"), "6.6 DemandBadge renders CRITICAL classification");

  const badgeLow = renderToStaticMarkup(React.createElement(DemandBadge, { level: "LOW" }));
  check(badgeLow.includes("Low Demand"), "6.7 DemandBadge renders LOW classification");

  const relBadge = renderToStaticMarkup(React.createElement(ReliabilityBadge, { level: "MODERATE" }));
  check(relBadge.includes("Moderate Reliability") && !relBadge.includes("%"), "6.8 ReliabilityBadge renders qualitative label without percentage");

  const barMarkup = renderToStaticMarkup(
    React.createElement(UtilizationProgressBar, { utilization: 75.5, demandLevel: "HIGH" })
  );
  check(barMarkup.includes('role="progressbar"') && barMarkup.includes("75.5%"), "6.9 UtilizationProgressBar renders accessible progressbar");

  const clampedBar = renderToStaticMarkup(
    React.createElement(UtilizationProgressBar, { utilization: 120, demandLevel: "CRITICAL" })
  );
  check(clampedBar.includes('aria-valuenow="100"'), "6.10 UtilizationProgressBar clamps aria-valuenow at 100");

  console.log("\n===============================================================");
  console.log(` FRONTEND TEST SUITE COMPLETED: ${passed}/${total} PASSED`);
  console.log("===============================================================");

  assert.equal(failed, 0, `${failed} test(s) failed`);
}

run().catch((err) => {
  console.error("Test run aborted:", err);
  process.exit(1);
});
