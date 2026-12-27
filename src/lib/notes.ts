// Private notes about a district. They stay on this phone.
const KEY = 'bd.notes';
type Notes = Record<string, string>;

export function readNotes(): Notes {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' ? (v as Notes) : {};
  } catch {
    return {};
  }
}

export function keepNote(id: string, text: string): void {
  const notes = readNotes();
  if (text.trim()) notes[id] = text;
  else delete notes[id];
  try {
    localStorage.setItem(KEY, JSON.stringify(notes));
  } catch {
    // Private mode or a full phone: the text stays on screen only.
  }
}
