#!/usr/bin/env node
import process from "node:process";
import { run } from "@sveltenative/core/create";

await run(process.argv.slice(2));
