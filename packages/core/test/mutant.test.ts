import { describe, expect, it } from "vitest";
import {
  applyMutant,
  type Location,
  locationOffsets,
  mutantDiff,
  readReport,
  sliceLocation,
} from "../src/index.js";
import { sampleReportJson, sampleSource } from "./fixtures.js";

const report = readReport(sampleReportJson());
const allMutants = Object.entries(report.files).flatMap(([file, { mutants }]) =>
  mutants.map((mutant) => ({ file, mutant })),
);

/** Throws a SyntaxError when `code` (an ES module) does not parse. Compiles, never runs. */
function parses(code: string): void {
  new Function(code.replace(/^export /gm, ""));
}

/** What the original text must look like for each mutator Stryker used on the sample. */
const originalShape: Record<string, RegExp> = {
  ArithmeticOperator: /^\S.* [-+*/] .*\S$/,
  AssignmentOperator: /^\w+ [-+]= .+$/,
  BlockStatement: /^\{[\s\S]*\}$/,
  BooleanLiteral: /^(true|false)$/,
  ConditionalExpression: /^\S.* (<|<=|>=|===|&&) .*\S$/,
  EqualityOperator: /^\S+ (<|>=|===) \S+$/,
  LogicalOperator: /^\S.* (&&|\?\?) .*\S$/,
  ObjectLiteral: /^\{.*\}$/,
  StringLiteral: /^(["`]).*\1$/,
};

describe("applyMutant on every mutant in the real fixture", () => {
  it("covers all 51 mutants", () => {
    expect(allMutants).toHaveLength(51);
  });

  it.each(allMutants)("$file #$mutant.id $mutant.mutatorName", ({ file, mutant }) => {
    const source = sampleSource(file);
    const { location, replacement } = mutant;
    const original = sliceLocation(source, location);
    const [start, end] = locationOffsets(source, location);

    // Exactly the original slice is replaced; everything around it is untouched.
    const mutated = applyMutant(source, location, replacement);
    expect(mutated).toBe(source.slice(0, start) + replacement + source.slice(end));
    expect(mutated.slice(0, start)).toBe(source.slice(0, start));
    expect(mutated.slice(start + replacement.length)).toBe(source.slice(end));
    expect(original.length).toBe(end - start);

    // The slice is the whole syntax node the mutator targets, so the mutant still parses:
    // an off-by-one column would cut a token in half or leave a stray character.
    expect(original).toMatch(originalShape[mutant.mutatorName] ?? /^$/);
    expect(original).not.toBe(replacement);
    expect(() => parses(mutated)).not.toThrow();
    // The location's start column is where the original begins on its line.
    const firstLine = source.split("\n")[location.start.line - 1] ?? "";
    expect(firstLine.slice(location.start.column - 1).startsWith(original.split("\n")[0] ?? "")).toBe(true);
  });

  it("replaces the known originals of a few mutants", () => {
    const byId = new Map(allMutants.map(({ file, mutant }) => [mutant.id, { file, mutant }]));
    const originalOf = (id: string) => {
      const entry = byId.get(id);
      if (entry === undefined) throw new Error(`no mutant ${id}`);
      return sliceLocation(sampleSource(entry.file), entry.mutant.location);
    };
    expect(originalOf("2")).toBe("sum += item.price * item.qty");
    expect(originalOf("7")).toBe("total < FREE_SHIPPING_FROM");
    expect(originalOf("14")).toBe('"SAVE10"');
    expect(originalOf("32")).toBe("stock[item.sku] ?? 0");
    expect(originalOf("41")).toBe("{ ...stock }");
    expect(originalOf("49")).toBe(
      `\`not enough stock for \${item.sku}: have \${onHand}, need \${item.qty}\``,
    );
  });
});

describe("applyMutant", () => {
  const source = "const a = 1;\nconst b = a + 2;\n";
  const at = (sl: number, sc: number, el: number, ec: number): Location => ({
    start: { line: sl, column: sc },
    end: { line: el, column: ec },
  });

  it("uses 1-based lines and columns with an exclusive end", () => {
    expect(applyMutant(source, at(2, 11, 2, 16), "a - 2")).toBe("const a = 1;\nconst b = a - 2;\n");
    expect(applyMutant(source, at(1, 1, 1, 6), "let")).toBe("let a = 1;\nconst b = a + 2;\n");
  });

  it("replaces across lines", () => {
    expect(applyMutant(source, at(1, 11, 2, 16), "0")).toBe("const a = 0;\n");
  });

  it("inserts at an empty location", () => {
    expect(applyMutant(source, at(1, 13, 1, 13), " // x")).toBe("const a = 1; // x\nconst b = a + 2;\n");
  });

  it("rejects locations outside the source", () => {
    expect(() => applyMutant(source, at(4, 1, 4, 2), "x")).toThrow(RangeError);
    expect(() => applyMutant(source, at(1, 1, 1, 14), "x")).toThrow("past the end of line 1");
    expect(() => applyMutant(source, at(1, 0, 1, 2), "x")).toThrow("outside the source");
    expect(() => applyMutant(source, at(2, 5, 1, 2), "x")).toThrow("before start");
  });
});

describe("mutantDiff", () => {
  const source = sampleSource("src/cart.js");
  const mutant = (id: string) => {
    const found = report.files["src/cart.js"]?.mutants.find((m) => m.id === id);
    if (found === undefined) throw new Error(`no mutant ${id}`);
    return found;
  };

  it("shows a one-line change with two lines of context", () => {
    expect(mutantDiff("src/cart.js", source, mutant("3"))).toBe(
      [
        "--- a/src/cart.js",
        "+++ b/src/cart.js",
        "@@ -7,5 +7,5 @@",
        "   let sum = 0;",
        "   for (const item of items) {",
        "-    sum += item.price * item.qty;",
        "+    sum += item.price / item.qty;",
        "   }",
        "   return sum;",
      ].join("\n"),
    );
  });

  it("shows a multi-line block collapsing", () => {
    expect(mutantDiff("src/cart.js", source, mutant("26"), { context: 1 })).toBe(
      [
        "--- a/src/cart.js",
        "+++ b/src/cart.js",
        "@@ -24,5 +24,3 @@",
        "   }",
        '-  if (code === "FREESHIP" && total >= FREE_SHIPPING_FROM) {',
        "-    return total - SHIPPING_FEE;",
        "-  }",
        '+  if (code === "FREESHIP" && total >= FREE_SHIPPING_FROM) {}',
        "   return total;",
      ].join("\n"),
    );
  });

  it("clips context at the start and end of the file", () => {
    const diff = mutantDiff("x.js", "a;\nb;\n", {
      location: { start: { line: 1, column: 1 }, end: { line: 1, column: 2 } },
      replacement: "c",
    });
    expect(diff).toBe(["--- a/x.js", "+++ b/x.js", "@@ -1,2 +1,2 @@", "-a;", "+c;", " b;"].join("\n"));
  });

  it("works for every mutant in the fixture", () => {
    for (const { file, mutant: m } of allMutants) {
      const diff = mutantDiff(file, sampleSource(file), m);
      expect(diff.startsWith(`--- a/${file}\n+++ b/${file}\n@@ -`)).toBe(true);
      expect(diff).toContain(`+`);
    }
  });
});
