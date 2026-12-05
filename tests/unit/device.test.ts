import { describe, expect, it } from "vitest";
import { classifyDevice } from "@/lib/device";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";
const IPAD =
  "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1";
const MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15";

describe("classifyDevice", () => {
  it("iPhone", () =>
    expect(classifyDevice(IPHONE)).toEqual({ deviceType: "MOBILE", deviceOs: "IOS" }));
  it("Android", () =>
    expect(classifyDevice(ANDROID)).toEqual({ deviceType: "MOBILE", deviceOs: "ANDROID" }));
  it("iPad", () => expect(classifyDevice(IPAD)).toEqual({ deviceType: "TABLET", deviceOs: "IOS" }));
  it("escritorio", () =>
    expect(classifyDevice(MAC)).toEqual({ deviceType: "DESKTOP", deviceOs: "OTHER" }));
  it("vacío", () =>
    expect(classifyDevice(null)).toEqual({ deviceType: "OTHER", deviceOs: "OTHER" }));
});
