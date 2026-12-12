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

  it("keeps a stray quote in the middle of a cell instead of eating the rest of the file", () => {
    const text = 'Name,Year\nThe 12" Single,2001\nArrival,2016\n';
    expect(parseCsv(text)).toEqual([
      ["Name", "Year"],
      ['The 12" Single', "2001"],
      ["Arrival", "2016"],
    ]);
  });
});
