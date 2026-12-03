import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient } from "@libsql/client";

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE_URL = "http://localhost:3000";
const OUTPUT_DIR = path.resolve(process.cwd(), "screenshots");
const PORT = 9240;

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

const VIEWPORTS = [
  { name: "320", width: 320, height: 640, mobile: true },
  { name: "390", width: 390, height: 844, mobile: true },
  { name: "768", width: 768, height: 1024, mobile: false },
  { name: "1024", width: 1024, height: 768, mobile: false },
  { name: "1440", width: 1440, height: 900, mobile: false },
];

const ROUTES = [
  { name: "home", path: "/" },
  { name: "events", path: "/events" },
  { name: "blueprints27", path: "/events/blueprints-27" },
  { name: "lookup", path: "/lookup" },
  { name: "verify", path: "/verify" },
  { name: "contact", path: "/contact" },
  { name: "privacy", path: "/privacy" },
  { name: "admin", path: "/admin", auth: true },
  { name: "admin_attendance", path: "/admin/attendance", auth: true },
];

async function getOrCreateAdminToken() {
  try {
    const db = createClient({ url: "file:data/dsc_events.db" });
    const userRes = await db.execute("SELECT id FROM admin_users LIMIT 1");
    if (userRes.rows.length === 0) return null;
    const userId = String(userRes.rows[0].id);

    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const sessionId = "ses_" + crypto.randomBytes(8).toString("hex");
    const expiresAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    const now = new Date().toISOString();

    await db.execute({
      sql: `INSERT INTO admin_sessions (id, user_id, token_hash, expires_at, created_at)
            VALUES (?, ?, ?, ?, ?)`,
      args: [sessionId, userId, tokenHash, expiresAt, now],
    });

    return token;
  } catch (err) {
    console.warn("Could not generate admin token:", err.message);
    return null;
  }
}

async function captureRouteViewport(route, vp, adminToken) {
  const fileName = `${route.name}_${vp.name}px.png`;
  const filePath = path.join(OUTPUT_DIR, fileName);
  const targetUrl = `${BASE_URL}${route.path}`;

  const chrome = spawn(CHROME_PATH, [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    "--hide-scrollbars",
    "--disable-gpu",
    "about:blank",
  ]);

  try {
    let page = null;
    for (let attempt = 0; attempt < 12; attempt++) {
      await new Promise((r) => setTimeout(r, 350));
      try {
        const res = await fetch(`http://127.0.0.1:${PORT}/json`);
        const list = await res.json();
        page = list.find((p) => p.type === "page");
        if (page) break;
      } catch {}
    }
    if (!page) throw new Error(`No page target found for Chrome CDP.`);

    const socket = new WebSocket(page.webSocketDebuggerUrl);

    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        socket.close();
        reject(new Error(`Timeout capturing ${fileName}`));
      }, 15000);

      socket.onopen = () => {
        socket.send(JSON.stringify({ id: 1, method: "Network.enable" }));
        if (route.auth && adminToken) {
          socket.send(
            JSON.stringify({
              id: 2,
              method: "Network.setCookie",
              params: {
                name: "dsc_admin_token",
                value: adminToken,
                domain: "localhost",
                path: "/",
              },
            })
          );
        }
        socket.send(
          JSON.stringify({
            id: 3,
            method: "Emulation.setDeviceMetricsOverride",
            params: {
              width: vp.width,
              height: vp.height,
              deviceScaleFactor: 1,
              mobile: vp.mobile,
            },
          })
        );
        socket.send(
          JSON.stringify({
            id: 4,
            method: "Page.navigate",
            params: { url: targetUrl },
          })
        );
      };

      socket.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id === 4) {
          if (route.auth) {
            let checkAttempts = 0;
            const checkInterval = setInterval(() => {
              checkAttempts++;
              try {
                socket.send(
                  JSON.stringify({
                    id: 100 + checkAttempts,
                    method: "Runtime.evaluate",
                    params: {
                      expression: "Boolean(document.querySelector('[data-admin-ready=\"true\"]'))",
                    },
                  })
                );
              } catch {}
            }, 300);

            socket.onmessage = (checkEvent) => {
              const checkMsg = JSON.parse(checkEvent.data);
              if (checkMsg.id >= 100 && checkMsg.id < 200) {
                if (checkMsg.result?.result?.value === true || checkAttempts >= 15) {
                  clearInterval(checkInterval);
                  setTimeout(() => {
                    socket.send(
                      JSON.stringify({
                        id: 5,
                        method: "Page.captureScreenshot",
                        params: { format: "png" },
                      })
                    );
                  }, 500);
                }
              } else if (checkMsg.id === 5) {
                clearTimeout(timeout);
                const buffer = Buffer.from(checkMsg.result.data, "base64");
                fs.writeFileSync(filePath, buffer);
                socket.close();
                resolve();
              }
            };
          } else {
            setTimeout(() => {
              socket.send(
                JSON.stringify({
                  id: 5,
                  method: "Page.captureScreenshot",
                  params: {
                    format: "png",
                  },
                })
              );
            }, 1200);
          }
        } else if (msg.id === 5) {
          clearTimeout(timeout);
          const buffer = Buffer.from(msg.result.data, "base64");
          fs.writeFileSync(filePath, buffer);
          socket.close();
          resolve();
        }
      };

      socket.onerror = (err) => {
        clearTimeout(timeout);
        reject(err);
      };
    });

    console.log(`✓ ${fileName} (${fs.statSync(filePath).size} bytes)`);
    return true;
  } catch (err) {
    console.error(`✗ ${fileName}:`, err.message);
    return false;
  } finally {
    chrome.kill();
    await new Promise((r) => setTimeout(r, 200));
  }
}

async function main() {
  const adminToken = await getOrCreateAdminToken();
  console.log(`Starting CDP capture: ${ROUTES.length} routes × ${VIEWPORTS.length} viewports = ${ROUTES.length * VIEWPORTS.length} targets`);
  if (adminToken) {
    console.log("Admin session authenticated for protected dashboard routes.");
  } else {
    console.warn("No admin user found; capturing admin routes unauthenticated.");
  }

  let successCount = 0;
  let failCount = 0;

  for (const route of ROUTES) {
    for (const vp of VIEWPORTS) {
      const ok = await captureRouteViewport(route, vp, adminToken);
      if (ok) successCount++;
      else failCount++;
    }
  }

  console.log(`CDP Capture complete: ${successCount} captured, ${failCount} failed.`);
}

main().catch(console.error);
