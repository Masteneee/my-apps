import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv";

describe("parseCsv", () => {
  it("handles quotes, commas and line breaks inside a cell", () => {
    const text = '﻿Name,Year\r\n"Crouching Tiger, Hidden Dragon",2000\n"Say ""Hi""",1999\n"Two\nlines",2001\n';
    expect(parseCsv(text)).toEqual([
      ["Name", "Year"],
      ["Crouching Tiger, Hidden Dragon", "2000"],
      ['Say "Hi"', "1999"],
      ["Two\nlines", "2001"],
    ]);
  });
});
