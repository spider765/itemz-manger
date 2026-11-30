// app/javascript/scan.js (or wherever your scanner script lives)
//
// Needs on the scan page:
//   <div id="qr-reader"></div>
//   <div id="scan-result"></div>   (optional; falls back to alert())

const RESUME_DELAY_MS = 2000;   // pause between scans so one code = one scan
const ASK_TO_ADJUST   = true;   // after a scan, offer to add/remove more

let qrReader = null;
let busy = false;

function csrfToken() {
  const meta = document.querySelector('meta[name="csrf-token"]');
  return meta ? meta.content : "";
}

function showMessage(text, isError = false) {
  const box = document.getElementById("scan-result");
  if (box) {
    box.textContent = text;
    box.style.color = isError ? "#b00020" : "#1b5e20";
  } else {
    alert(text);
  }
}

async function postJSON(url, body) {
  const response = await fetch(url, {
    method: "POST",
    credentials: "same-origin", // send the login session cookie
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json", // so Rails takes the format.json branch
      "X-CSRF-Token": csrfToken()
    },
    body: JSON.stringify(body)
  });

  let data = {};
  const type = response.headers.get("content-type") || "";
  if (type.includes("application/json")) {
    data = await response.json();
  }

  if (response.status === 401) {
    throw new Error("You are not logged in on this device. Please sign in and try again.");
  }
  if (!response.ok || data.error) {
    throw new Error(data.error || `Request failed (${response.status}).`);
  }
  return data;
}

async function adjustQuantity(good) {
  if (!ASK_TO_ADJUST) return;

  const wantsChange = confirm(
    `${good.brand} now has ${good.quantity} in stock.\nAdjust the quantity further?`
  );
  if (!wantsChange) return;

  const add = confirm('Click "OK" to ADD stock, "Cancel" to REMOVE stock.');
  const actionType = add ? "add" : "remove";
  const input = prompt(`Enter amount to ${actionType}:`, "1");
  const amount = parseInt(input, 10);

  if (!amount || amount <= 0) {
    showMessage("Invalid amount entered.", true);
    return;
  }

  const result = await postJSON("/goods/update_quantity", {
    id: good.id, // look up by id, not name (names can repeat)
    action_type: actionType,
    amount: amount
  });
  showMessage(result.message);
}

async function handleScan(decodedText) {
  if (busy) return;           // ignore repeat reads of the same code
  busy = true;

  try {
    qrReader.pause(true);     // freeze the camera while we talk to the server
  } catch (_) { /* older library versions */ }

  try {
    const data = await postJSON("/goods/process_qr", { qr_data: decodedText });
    showMessage(data.message);
    if (data.good) await adjustQuantity(data.good);
  } catch (err) {
    showMessage(err.message, true);
  } finally {
    setTimeout(() => {
      busy = false;
      try { qrReader.resume(); } catch (_) {}
    }, RESUME_DELAY_MS);
  }
}

function startScanner() {
  const container = document.getElementById("qr-reader");
  if (!container || qrReader) return; // not on the scan page, or already running

  // Phones/tablets only allow the camera on HTTPS (or localhost).
  if (!window.isSecureContext) {
    showMessage(
      "Camera blocked: open this page over HTTPS to scan from this device.",
      true
    );
    return;
  }

  qrReader = new Html5Qrcode("qr-reader");

  qrReader
    .start(
      { facingMode: "environment" },          // back camera on phones
      { fps: 10, qrbox: { width: 250, height: 250 } },
      handleScan,
      () => {}                                // per-frame "no code found"; ignore
    )
    .catch((err) => {
      showMessage(`Could not start camera: ${err}`, true);
      qrReader = null;
    });
}

function stopScanner() {
  if (!qrReader) return;
  qrReader.stop().catch(() => {}).finally(() => {
    qrReader.clear();
    qrReader = null;
    busy = false;
  });
}

// Works with and without Turbo
document.addEventListener("DOMContentLoaded", startScanner);
document.addEventListener("turbo:load", startScanner);
document.addEventListener("turbo:before-cache", stopScanner);