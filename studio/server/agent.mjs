/* The agent's side: it waits for what somebody asked in Studio, says what it's doing, and says when it's done */
import http from "node:http";
import { keyFile } from "./http.mjs";
import { readJson } from "./requests.mjs";

const NOT_RUNNING = "Studio isn't running. Start it: loxper-studio";
export function callStudio(folder, way, body = {}, CLOSED = NOT_RUNNING) {
  const key = readJson(keyFile(folder));
  if (!key) return Promise.reject(new Error(CLOSED));
  return new Promise((ok, no) => {
    const closed = () => no(new Error(CLOSED));
    const req = http.request({ host: "127.0.0.1", port: key.port, path: "/agent/" + way, method: "POST", headers: { "x-studio-key": key.token, "content-type": "application/json" } }, (res) => {
      let text = ""; res.setEncoding("utf8"); res.on("data", (c) => (text += c)); res.on("error", closed);
      res.on("end", () => { let answer; try { answer = JSON.parse(text); } catch { return closed(); } answer.error ? no(new Error(answer.error)) : ok(answer); });
    });
    req.on("error", closed); req.end(JSON.stringify(body));
  });
}
