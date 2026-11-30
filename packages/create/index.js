#!/usr/bin/env node
import process from "node:process";
import { start } from "@sveltenative/swiftui/create";

await start(process.argv.slice(2));
