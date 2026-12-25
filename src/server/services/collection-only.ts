import { AppError } from "./errors";

/** Obsolete generation entry points cannot create synthetic research records. */
export function collectionOnly(): void {
  throw new AppError(
    "forbidden",
    "Lyze is for collecting research data. Enter or import your material.",
  );
}
