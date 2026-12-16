import { handle } from "bun";

const port = Number(process.env.PORT || 3002);

const server = Bun.serve({
  port,
  async fetch(req) {
    if (req.url === "/") {
      return new Response("Hello World from API!");
    }
    if (req.url === "/health") {
      return new Response(JSON.stringify({ status: "ok" }), {
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response("Not Found", { status: 404 });
  },
});

console.log(`API running on http://localhost:${port}`);
