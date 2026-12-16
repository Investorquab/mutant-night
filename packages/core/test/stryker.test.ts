import { describe, expect, it } from "vitest";
import { readReport, summary, survivors } from "../src/index.js";
import { sampleReportJson, sampleSource } from "./fixtures.js";

describe("readReport", () => {
  it("accepts a real Stryker report", () => {
    const report = readReport(sampleReportJson());
    expect(Object.keys(report.files).sort()).toEqual(["src/cart.js", "src/stock.js"]);
    expect(report.files["src/cart.js"]?.mutants).toHaveLength(30);
    expect(report.files["src/stock.js"]?.mutants).toHaveLength(21);
  });

  it("keeps the source the report was made from", () => {
    const report = readReport(sampleReportJson());
    for (const [file, { source }] of Object.entries(report.files)) {
      expect(source).toBe(sampleSource(file));
    }
  });

  it("rejects a value that is not an object", () => {
    expect(() => readReport(null)).toThrow("Invalid Stryker report: report must be an object");
    expect(() => readReport([])).toThrow("report must be an object");
  });

  it("names a missing top-level field", () => {
    expect(() => readReport({ schemaVersion: "2" })).toThrow("report.files is missing");
    expect(() => readReport({ files: {} })).toThrow("report.schemaVersion is missing");
  });

  it("names the first missing field of a file", () => {
    const json = sampleReportJson() as { files: Record<string, Record<string, unknown>> };
    delete json.files["src/stock.js"]?.source;
    expect(() => readReport(json)).toThrow('report.files["src/stock.js"].source is missing');
  });

  it("names the first missing field of a mutant, with its index", () => {
    const json = sampleReportJson() as {
      files: Record<string, { mutants: { location: { end: Record<string, unknown> } }[] }>;
    };
    const mutant = json.files["src/cart.js"]?.mutants[4];
    delete mutant?.location.end.column;
    expect(() => readReport(json)).toThrow(
      'report.files["src/cart.js"].mutants[4].location.end.column is missing',
    );
  });

  it("rejects malformed values", () => {
    const mutant = { id: "1", mutatorName: "X", replacement: "y" };
    const location = { start: { line: 1, column: 1 }, end: { line: 1, column: 2 } };
    const report = (m: object) => ({
      schemaVersion: "2",
      files: { "a.js": { language: "javascript", source: "x", mutants: [m] } },
    });
    expect(() => readReport(report({ ...mutant, location, status: "Killed" }))).not.toThrow();
    expect(() => readReport(report({ ...mutant, location, status: "Dead" }))).toThrow(
      'mutants[0].status has unknown value "Dead"',
    );
    expect(() => readReport(report({ ...mutant, id: 1, location, status: "Killed" }))).toThrow(
      "mutants[0].id must be a string, got number",
    );
    expect(() =>
      readReport(report({ ...mutant, location: { ...location, start: { line: 0, column: 1 } } })),
    ).toThrow("mutants[0].location.start.line must be a positive integer");
    expect(() => readReport(report({ ...mutant, location, status: "Survived", coveredBy: [1] }))).toThrow(
      "mutants[0].coveredBy must be an array of strings",
    );
    expect(() =>
      readReport({ schemaVersion: "2", files: { "a.js": { language: "js", source: "", mutants: {} } } }),
    ).toThrow('report.files["a.js"].mutants must be an array');
  });
});

describe("summary", () => {
  it("matches what Stryker printed for the sample", () => {
    const result = summary(readReport(sampleReportJson()));
    expect(result.total).toBe(51);
    expect(result.counts).toEqual({
      Killed: 28,
      Survived: 23,
      NoCoverage: 0,
      Timeout: 0,
      CompileError: 0,
      RuntimeError: 0,
      Ignored: 0,
      Pending: 0,
    });
    expect(result.score).toBe(54.9);
  });

  it("scores an empty report as 0", () => {
    expect(summary({ schemaVersion: "2", files: {} })).toMatchObject({ total: 0, score: 0 });
  });
});

describe("survivors", () => {
  const report = readReport(sampleReportJson());
  const list = survivors(report);

  it("lists every surviving mutant, per file as Stryker printed", () => {
    expect(list).toHaveLength(23);
    expect(list.filter((s) => s.file === "src/cart.js")).toHaveLength(15);
    expect(list.filter((s) => s.file === "src/stock.js")).toHaveLength(8);
    const survivedIds = Object.values(report.files)
      .flatMap((file) => file.mutants)
      .filter((m) => m.status === "Survived")
      .map((m) => m.id);
    expect(list.map((s) => s.id)).toEqual(survivedIds);
  });

  it("carries the mutant's details and the exact text it replaces", () => {
    expect(list.find((s) => s.id === "3")).toEqual({
      id: "3",
      file: "src/cart.js",
      mutator: "ArithmeticOperator",
      replacement: "item.price / item.qty",
      location: { start: { line: 9, column: 12 }, end: { line: 9, column: 33 } },
      original: "item.price * item.qty",
      coveredBy: ["0", "3"],
    });
    expect(list.find((s) => s.id === "38")).toMatchObject({
      file: "src/stock.js",
      mutator: "BooleanLiteral",
      original: "false",
      replacement: "true",
    });
    expect(list.find((s) => s.id === "26")?.original).toBe("{\n    return total - SHIPPING_FEE;\n  }");
  });

  it("gives an empty coveredBy when the report has none", () => {
    const location = { start: { line: 1, column: 1 }, end: { line: 1, column: 2 } };
    const [only] = survivors({
      schemaVersion: "2",
      files: {
        "a.js": {
          language: "javascript",
          source: "1;",
          mutants: [{ id: "0", mutatorName: "X", replacement: "2", location, status: "Survived" }],
        },
      },
    });
    expect(only?.coveredBy).toEqual([]);
    expect(only?.original).toBe("1");
  });
});
