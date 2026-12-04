export type DriveMatch = {
  highlight1080: string;
  highlight4k: string;
  ceremony: string;
  reception: string;
  note: string;
};

export function parseDriveFolderId(input: string) {
  const trimmed = input.trim();
  const folder = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folder) return folder[1];
  const query = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (query) return query[1];
  if (/^[a-zA-Z0-9_-]{10,}$/.test(trimmed)) return trimmed;
  return null;
}

function fileLink(file: { id: string; webViewLink?: string }) {
  return file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`;
}

export async function matchDriveFilms(folderUrl: string): Promise<DriveMatch> {
  const empty: DriveMatch = { highlight1080: "", highlight4k: "", ceremony: "", reception: "", note: "" };
  const id = parseDriveFolderId(folderUrl);
  if (!id) {
    return { ...empty, note: folderUrl.trim() ? "That link does not look like a Google Drive folder." : "" };
  }
  const token = process.env.GOOGLE_DRIVE_ACCESS_TOKEN;
  const key = process.env.GOOGLE_DRIVE_API_KEY;
  if (!token && !key) {
    return { ...empty, note: "No Drive credential is set. The four links stay manual until GOOGLE_DRIVE_ACCESS_TOKEN or GOOGLE_DRIVE_API_KEY is present." };
  }
  const q = encodeURIComponent(`'${id}' in parents and trashed = false`);
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,webViewLink)&pageSize=100${key && !token ? `&key=${encodeURIComponent(key)}` : ""}`;
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    return { ...empty, note: "Drive did not list that folder. Paste the four film links by hand." };
  }
  const payload = (await response.json()) as { files?: { id: string; name: string; webViewLink?: string }[] };
  const files = payload.files ?? [];
  const pick = (test: (name: string) => boolean) => {
    const file = files.find((item) => test(item.name.toLowerCase()));
    return file ? fileLink(file) : "";
  };
  return {
    highlight1080: pick((name) => name.includes("highlight") && name.includes("1080")),
    highlight4k: pick((name) => name.includes("highlight") && (name.includes("4k") || name.includes("2160") || name.includes("uhd"))),
    ceremony: pick((name) => name.includes("ceremony")),
    reception: pick((name) => name.includes("reception")),
    note: files.length
      ? `Drive listed ${files.length} file${files.length === 1 ? "" : "s"}. Empty tiles had no matching filename.`
      : "Drive listed the folder and it was empty.",
  };
}
