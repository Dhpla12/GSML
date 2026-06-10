import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const port = Number(process.env.PORT ?? 8787);

const send = (response, status, payload, contentType = "application/json") => {
  response.writeHead(status, {
    "content-type": contentType,
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type"
  });
  response.end(typeof payload === "string" ? payload : JSON.stringify(payload));
};

const readBody = async (request) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
};

const scenarios = [
  "earth-escape",
  "voyager-jupiter",
  "cassini-vej",
  "mars-insertion",
  "lunar-capture"
];

const server = http.createServer(async (request, response) => {
  if (!request.url) return send(response, 404, { error: "missing url" });
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (request.method === "OPTIONS") return send(response, 204, "");
  if (url.pathname === "/api/health") return send(response, 200, { ok: true, service: "astrodynamics-lab-backend" });
  if (url.pathname === "/api/scenarios") return send(response, 200, { scenarios });
  if (url.pathname === "/api/export-schema") {
    return send(response, 200, {
      columns: ["time_s", "position_m", "velocity_mps", "acceleration_mps2", "specific_energy_j_kg", "delta_v_mps", "fuel_kg"],
      formats: ["csv", "json", "excel", "matlab"]
    });
  }
  if (url.pathname === "/api/propagate" && request.method === "POST") {
    const body = await readBody(request);
    const payload = body ? JSON.parse(body) : {};
    return send(response, 202, {
      accepted: true,
      scenarioId: payload.scenarioId ?? "earth-escape",
      note: "Browser worker propagation is the reference implementation; this endpoint is ready for detached batch orchestration."
    });
  }
  if (url.pathname === "/" || url.pathname.startsWith("/assets/") || url.pathname.startsWith("/GSML_User_Guide.")) {
    try {
      const file = url.pathname === "/" ? "dist/index.html" : url.pathname.startsWith("/GSML_User_Guide.") ? `public${url.pathname}` : `dist${url.pathname}`;
      const content = await readFile(join(root, file));
      const type = file.endsWith(".js")
        ? "text/javascript"
        : file.endsWith(".css")
          ? "text/css"
          : file.endsWith(".pdf")
            ? "application/pdf"
            : file.endsWith(".md")
              ? "text/markdown"
              : "text/html";
      return send(response, 200, content, type);
    } catch {
      return send(response, 404, { error: "build artifact not found; run npm run build first" });
    }
  }
  return send(response, 404, { error: "not found" });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Astrodynamics backend listening on http://127.0.0.1:${port}`);
});
