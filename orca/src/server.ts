import fs from "node:fs";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { getConfig } from "./config.js";
import { projectRoutes } from "./project/project.routes.js";

const app = new Hono();

app.route("/projects", projectRoutes);

app.onError((error, c) => {
	console.error(error);
	return c.json({ error: "Internal server error" }, 500);
});

const { port, dataDir } = getConfig();
fs.mkdirSync(dataDir, { recursive: true });

serve(
	{
		fetch: app.fetch,
		port
	},
	(info) => {
		console.log(`Orca server listening on http://localhost:${info.port}`);
	}
);
