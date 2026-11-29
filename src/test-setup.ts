import { afterEach } from "vitest";
import { installBridge } from "./test-host.ts";
import { cleanup } from "./testing.ts";

installBridge();
afterEach(cleanup);
