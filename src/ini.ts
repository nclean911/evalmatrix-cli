export type IniSection = Record<string, string>;

export type IniFile = Record<string, IniSection>;

export function parseIni(text: string): IniFile {
  const sections: IniFile = { default: {} };
  let current = "default";
  const lines = text.split(/\r?\n/);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line.length === 0 || line.startsWith(";") || line.startsWith("#")) {
      continue;
    }
    if (line.startsWith("[")) {
      if (!line.endsWith("]")) {
        throw new Error(`unterminated section header on line ${index + 1}`);
      }
      const name = line.slice(1, -1).trim();
      if (name.length === 0) {
        throw new Error(`empty section name on line ${index + 1}`);
      }
      current = name;
      if (!(current in sections)) {
        sections[current] = {};
      }
      continue;
    }
    const separator = line.indexOf("=");
    if (separator <= 0) {
      throw new Error(`expected key = value on line ${index + 1}`);
    }
    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    sections[current][key] = value;
  }

  return sections;
}

export function listValue(value: string | undefined): string[] {
  if (value === undefined) {
    return [];
  }
  return value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function required(section: IniSection, key: string): string {
  const value = section[key];
  if (value === undefined || value.length === 0) {
    throw new Error(`missing required key: ${key}`);
  }
  return value;
}
