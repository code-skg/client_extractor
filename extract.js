/**
 * npm i googleapis
 * Node 18+
 */

const { google } = require("googleapis");

const API_KEY = process.env.PLACES_API_KEY;
const SHEET_ID = process.env.SPREADSHEET_ID;
const SHEET_NAME = "Sheet1";

// 👇 Set your location (for "near me")
const USER_LOCATION = {
  latitude: 23.2599,   // Bhopal
  longitude: 77.4126,
};

// ---------- SEARCH ----------
async function searchPlaces(query, useLocation = false) {
  const body = {
    textQuery: query,
  };

  // if "near me"
  if (useLocation) {
    body.locationBias = {
      circle: {
        center: USER_LOCATION,
        radius: 5000, // 5km
      },
    };
  }

  const res = await fetch(
    "https://places.googleapis.com/v1/places:searchText",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": API_KEY,
        "X-Goog-FieldMask": "places.id,places.displayName",
      },
      body: JSON.stringify(body),
    }
  );

  const data = await res.json();
  return data.places || [];
}

// ---------- DETAILS ----------
async function getDetails(placeId) {
  const res = await fetch(
    `https://places.googleapis.com/v1/places/${placeId}`,
    {
      headers: {
        "X-Goog-Api-Key": API_KEY,
        "X-Goog-FieldMask":
          "displayName,formattedAddress,location,nationalPhoneNumber",
      },
    }
  );

  return res.json();
}

// ---------- GOOGLE SHEETS ----------
async function appendRows(rows) {
  const auth = new google.auth.GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const sheets = google.sheets({ version: "v4", auth });

  await sheets.spreadsheets.values.append({
    spreadsheetId: SHEET_ID,
    range: `${SHEET_NAME}!A:E`,
    valueInputOption: "RAW",
    requestBody: {
      values: rows,
    },
  });
}

// ---------- MAIN ----------
async function main() {
  const input = process.argv.slice(2).join(" ").toLowerCase();

  if (!input) {
    console.log('Usage: node script.js "gym near me"');
    return;
  }

  const isNearMe = input.includes("near me");

  const places = await searchPlaces(input, isNearMe);

  if (!places.length) {
    console.log("No results");
    return;
  }

  const rows = [];

  for (const place of places.slice(0, 10)) {
    const details = await getDetails(place.id);

    rows.push([
      details.displayName?.text || "",
      details.nationalPhoneNumber || "",
      details.formattedAddress || "",
      details.location?.latitude || "",
      details.location?.longitude || "",
    ]);
  }

  await appendRows(rows);

  console.log("✅ Saved", rows.length, "gyms to sheet");
}

main();