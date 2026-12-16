/** A position in a source file as Stryker reports it: line and column are both 1-based. */
export interface Position {
  line: number;
  column: number;
}

/**
 * The span a mutant replaces. `start` is the first character replaced; `end` is the
 * position just after the last one (exclusive), as in Stryker's report.
 */
export interface Location {
  start: Position;
  end: Position;
}

/** What `mutantDiff` needs to know about a mutant. */
export interface MutantChange {
  location: Location;
  replacement: string;
}

export interface DiffOptions {
  /** Unchanged lines shown before and after the change. Defaults to 2. */
  context?: number;
}

function lineStarts(source: string): number[] {
  const starts = [0];
  for (let i = 0; i < source.length; i++) {
    if (source[i] === "\n") {
      starts.push(i + 1);
    }
  }
  return starts;
}

function offsetOf(source: string, starts: number[], position: Position, name: string): number {
  const { line, column } = position;
  const lineStart = starts[line - 1];
  if (!Number.isInteger(line) || !Number.isInteger(column) || lineStart === undefined || column < 1) {
    throw new RangeError(`${name} ${line}:${column} is outside the source (${starts.length} lines)`);
  }
  const nextStart = starts[line];
  const lineEnd = nextStart === undefined ? source.length : nextStart - 1;
  const offset = lineStart + column - 1;
  // The column just past the last character of a line is a valid (exclusive) end.
  if (offset > lineEnd) {
    throw new RangeError(`${name} ${line}:${column} is past the end of line ${line}`);
  }
  return offset;
}

/** Converts a Stryker location to `[start, end)` string offsets into `source`. */
export function locationOffsets(source: string, location: Location): [number, number] {
  const starts = lineStarts(source);
  const start = offsetOf(source, starts, location.start, "start");
  const end = offsetOf(source, starts, location.end, "end");
  if (end < start) {
    throw new RangeError(
      `end ${location.end.line}:${location.end.column} is before start ${location.start.line}:${location.start.column}`,
    );
  }
  return [start, end];
}

/** The exact source text a location covers. */
export function sliceLocation(source: string, location: Location): string {
  const [start, end] = locationOffsets(source, location);
  return source.slice(start, end);
}

/** Returns `source` with the text at `location` replaced by `replacement`. */
export function applyMutant(source: string, location: Location, replacement: string): string {
  const [start, end] = locationOffsets(source, location);
  return source.slice(0, start) + replacement + source.slice(end);
}

/**
 * A short unified-style diff of one mutant against `source`, with a few lines of
 * context, for reports and prompts.
 */
export function mutantDiff(
  file: string,
  source: string,
  mutant: MutantChange,
  options: DiffOptions = {},
): string {
  const context = options.context ?? 2;
  const { start, end } = mutant.location;
  const [startOffset, endOffset] = locationOffsets(source, mutant.location);

  const lines = source.split("\n");
  // A trailing newline does not start another line worth showing.
  const lastLine = source.endsWith("\n") ? lines.length - 1 : lines.length;

  // The changed lines, whole: from the start of the first to the end of the last.
  const changedFrom = startOffset - (start.column - 1);
  const changedTo = endOffset - (end.column - 1) + (lines[end.line - 1] ?? "").length;
  const removed = source.slice(changedFrom, changedTo).split("\n");
  const added = (
    source.slice(changedFrom, startOffset) +
    mutant.replacement +
    source.slice(endOffset, changedTo)
  ).split("\n");

  const firstLine = Math.max(1, start.line - context);
  const before = lines.slice(firstLine - 1, start.line - 1);
  const after = lines.slice(end.line, Math.max(end.line, Math.min(lastLine, end.line + context)));

  const oldCount = before.length + removed.length + after.length;
  const newCount = before.length + added.length + after.length;
  return [
    `--- a/${file}`,
    `+++ b/${file}`,
    `@@ -${firstLine},${oldCount} +${firstLine},${newCount} @@`,
    ...before.map((line) => ` ${line}`),
    ...removed.map((line) => `-${line}`),
    ...added.map((line) => `+${line}`),
    ...after.map((line) => ` ${line}`),
  ].join("\n");
}
