import { fetchWithAuth } from "./fetchWithAuth.js";

export async function translateText(text, language = "en") {
  const res = await fetchWithAuth("/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language }),
  });
  return res.json();
}

export async function translateSpeech(file, language = "en") {
  const form = new FormData();
  form.append("audio", file);
  form.append("language", language);

  const res = await fetchWithAuth("/speech-to-sign", {
    method: "POST",
    body: form,
  });
  return res.json();
}

export async function predictSignLanguage(file, language, existingWordsArray) {
  const form = new FormData();
  form.append("video", file);
  form.append("language", language);
  form.append("existingWords", JSON.stringify(existingWordsArray));

  const res = await fetchWithAuth("/sl2t/predict", {
    method: "POST",
    body: form,
  });
  return res.json();
}
