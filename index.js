const express = require("express");
const axios = require("axios");
require("dotenv").config();

const app = express();
app.use(express.json());

const { HUBSPOT_CLIENT_ID, HUBSPOT_CLIENT_SECRET, HUBSPOT_REDIRECT_URI, PORT } = process.env;

let accessToken = null;

app.get("/", (req, res) => {
  res.send(`
    <h2>HubSpot Practicum</h2>
    <p><a href="/connect">Connect to HubSpot</a></p>
    <p>After connecting, open <a href="/contacts">/contacts</a></p>
  `);
});

app.get("/connect", (req, res) => {
  if (!HUBSPOT_CLIENT_ID || HUBSPOT_CLIENT_ID.startsWith("PASTE")) {
    return res.status(500).send("Client ID missing. Fill your .env file first.");
  }

const scopes = ["crm.objects.contacts.read", "crm.objects.contacts.write"].join(" ");
  const authUrl =
    "https://app.hubspot.com/oauth/authorize" +
    `?client_id=${encodeURIComponent(HUBSPOT_CLIENT_ID)}` +
    `&redirect_uri=${encodeURIComponent(HUBSPOT_REDIRECT_URI)}` +
    `&scope=${encodeURIComponent(scopes)}`;

  res.redirect(authUrl);
});

app.get("/oauth/callback", async (req, res) => {
  const code = req.query.code;
  if (!code) return res.status(400).send("No code received. Start from /connect.");

  try {
    const tokenResponse = await axios.post(
      "https://api.hubapi.com/oauth/v1/token",
      new URLSearchParams({
        grant_type: "authorization_code",
        client_id: HUBSPOT_CLIENT_ID,
        client_secret: HUBSPOT_CLIENT_SECRET,
        redirect_uri: HUBSPOT_REDIRECT_URI,
        code
      }),
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    );

    accessToken = tokenResponse.data.access_token;
    res.send(`✅ Connected! Now open <a href="/contacts">/contacts</a>`);
  } catch (err) {
    console.error(err.response?.data || err.message);
    res.status(500).send("Token exchange failed. Check CMD logs.");
  }
});

app.get("/contacts", async (req, res) => {
  if (!accessToken) return res.status(401).send("Not connected. Go to /connect first.");

  try {
    const r = await axios.get(
      "https://api.hubapi.com/crm/v3/objects/contacts?limit=10",
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    res.send(`<pre>${JSON.stringify(r.data, null, 2)}</pre>`);
  } catch (err) {
    console.error(err.response?.data || err.message);
    res.status(500).send("Failed to fetch contacts. Check CMD logs.");
  }
});

// Webhook receiver (only needed if practicum includes webhooks)
app.post("/webhooks/hubspot", (req, res) => {
  console.log("✅ Webhook received:", JSON.stringify(req.body, null, 2));
  res.sendStatus(200);
});

app.listen(PORT || 3000, () => console.log(`Running: http://localhost:${PORT || 3000}`));
