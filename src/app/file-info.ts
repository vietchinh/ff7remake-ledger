// The loaded file as the page describes it. The caller passes the date format,
// so this stays free of the reader's locale and clock.

export interface FileInfo {
  readonly name: string;
  /** Its modification time, already formatted for the reader's locale. */
  readonly modifiedText: string;
}

/** How every view writes a save's time: "10 Dec 2026, 14:05" in the reader's locale. */
export const SAVED_TIME_FORMAT: Intl.DateTimeFormatOptions = Object.freeze({ dateStyle: "medium", timeStyle: "short" });

export function describeFile(file: Pick<File, "name" | "lastModified">, dateFormat: Intl.DateTimeFormat): FileInfo {
  return { name: file.name, modifiedText: dateFormat.format(file.lastModified) };
}
