import { describe, expect, it } from "vitest";
import { error, HttpError, redirect, Redirect } from "@sveltenative/core/kit";

const emDash = decodeURIComponent("%E2%80%94");

const redirectMessage = (status: string): string =>
  `Redirect status codes must be between 300 and 308 ${emDash} ${status} is invalid`;
const errorMessage = (status: string): string =>
  `HTTP error status codes must be between 400 and 599 ${emDash} ${status} is invalid`;

describe("redirect status validation", () => {
  it.each([200, 299, 309, 301.5, NaN])("rejects %s", (status) => {
    expect(() => redirect(status, "/x")).toThrow(
      new Error(redirectMessage(String(status))),
    );
  });

  it.each([300, 301, 302, 308])("throws a Redirect for %s", (status) => {
    expect(() => redirect(status, "/x")).toThrow(Redirect);
  });

  it("rejects an invalid status on the constructor", () => {
    expect(() => new Redirect(200, "/x")).toThrow(redirectMessage("200"));
  });
});

describe("error status validation", () => {
  it.each([302, 399, 600, 404.5, NaN])("rejects %s", (status) => {
    expect(() => error(status, "nope")).toThrow(
      new Error(errorMessage(String(status))),
    );
  });

  it.each([400, 418, 500, 599])("throws an HttpError for %s", (status) => {
    expect(() => error(status, "nope")).toThrow(HttpError);
  });

  it("rejects an invalid status on the constructor", () => {
    expect(() => new HttpError(302, { message: "x" })).toThrow(
      errorMessage("302"),
    );
  });
});
