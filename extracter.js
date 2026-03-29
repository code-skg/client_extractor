/**
 * npm i googleapis
 * Node 18+ recommended (for built-in fetch).
 *
 * Env vars:
 *   PLACES_API_KEY=your_google_maps_api_key
 *   SPREADSHEET_ID=your_google_sheet_id
 *   SHEET_NAME=Sheet1
 *
 * Auth for Sheets:
 *   Use Application Default Credentials or a service account via
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json
 */

const { google } = require("googleapis");

const PLACES_API_KEY = process.env.PLACES_API_KEY;
const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const SHEET_NAME = process.env.SHEET_NAME || "Sheet1";

if (!PLACES_API_KEY) throw new Error("Missing PLACES_API_KEY");
if (!SPREADSHEET_ID) throw new Error("Missing SPREADSHEET_ID");

async function textSearch(query) {
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": PLACES_API_KEY,
      // Keep the field mask small to reduce payload/cost.
      "X-Goog-FieldMask": "places.id,places.displayName",
    },
    body: JSON.stringify({
      textQuery: query,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Text search failed: ${res.status} ${text}`);
  }

  const data = await res.json();
  return data.places || [];
}

async function placeDetails(placeId) {
  const fields = [
    "id",
    "displayName",
    "formattedAddress",
    "location",
    "nationalPhoneNumber",
  ].join(",");

  const res = await fetch(`https://places.googleapis.com/v1/places/${placeId}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": PLACES_API_KEY,
      "X-Goog-FieldMask": fields,
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Place details failed: ${res.status} ${text}`);
  }

  return res.json();
}

async function appendToSheet(row) {
  const auth = new google.auth.GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const sheets = google.sheets({ version: "v4", auth });

  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_NAME}!A:E`,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: [row],
    },
  });
}

async function main() {
  const query = process.argv.slice(2).join(" ").trim();
  if (!query) {
    throw new Error('Usage: node extract.js "Discover Fitness Madhya Pradesh"');
  }

  const places = await textSearch(query);

  if (!places.length) {
    console.log("No results found.");
    return;
  }

  const top = places[0];
  const details = await placeDetails(top.id);

  const name = details.displayName?.text || top.displayName?.text || "";
  const phone = details.nationalPhoneNumber || "";
  const address = details.formattedAddress || "";
  const lat = details.location?.latitude ?? "";
  const lng = details.location?.longitude ?? "";

  await appendToSheet([name, phone, address, lat, lng]);

  console.log("Saved to sheet:", { name, phone, address, lat, lng });
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});